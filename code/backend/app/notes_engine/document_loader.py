"""Unified document loader (PDF, DOCX, TXT, Markdown) and SSRF-safe controlled URL retriever.

Strict guarantees:
- Only explicitly implemented and tested file formats are accepted (.pdf, .docx, .txt, .md, .markdown).
- Controlled URL retrieval validates every URL and every redirect hop against private/loopback/
  link-local/reserved IP ranges before connecting, and NEVER crawls websites automatically.
"""

from __future__ import annotations

import ipaddress
import socket
from pathlib import Path
from urllib.parse import urljoin, urlparse

import httpx

from app.core.exceptions import AppError
from app.notes_engine.docx_extractor import extract_docx_document
from app.notes_engine.pdf_extractor import extract_pdf_document
from app.notes_engine.text_processor import (
    ExtractedPage,
    LoadedDocument,
    clean_extracted_text,
    extract_commands_from_text,
    extract_headings_from_markdown,
    extract_html_structured_text,
    has_code_or_table_content,
)

SUPPORTED_EXTENSIONS: frozenset[str] = frozenset({".pdf", ".docx", ".txt", ".md", ".markdown"})
MAX_REDIRECT_HOPS = 5
MAX_URL_RESPONSE_BYTES = 5 * 1024 * 1024  # 5 MB safety cap


def _is_disallowed_ip(ip_str: str) -> bool:
    """Return True if an IP address is loopback, private, link-local, multicast, or reserved."""
    try:
        addr = ipaddress.ip_address(ip_str)
    except ValueError:
        return True
    return (
        addr.is_private
        or addr.is_loopback
        or addr.is_link_local
        or addr.is_multicast
        or addr.is_reserved
        or addr.is_unspecified
    )


def validate_public_url(url: str) -> str:
    """Validate http(s) URL syntax and block local/private/link-local SSRF destinations."""
    candidate = url.strip()
    parsed = urlparse(candidate)
    if parsed.scheme not in ("http", "https") or not parsed.netloc or not parsed.hostname:
        raise AppError(
            code="INVALID_URL",
            message="Provide a valid http:// or https:// documentation URL.",
            status_code=400,
        )

    host = parsed.hostname.lower().rstrip(".")
    if host in ("localhost", "localhost.localdomain") or host.endswith((".local", ".internal")):
        raise AppError(
            code="UNSAFE_URL_BLOCKED",
            message=f"Access to local or private network host '{host}' is blocked for security.",
            status_code=400,
        )

    # Check direct IP literal first
    try:
        ipaddress.ip_address(host)
        if _is_disallowed_ip(host):
            raise AppError(
                code="UNSAFE_URL_BLOCKED",
                message=f"Access to private/loopback IP address '{host}' is blocked for security.",
                status_code=400,
            )
    except ValueError:
        # Domain name: resolve DNS and inspect every returned IP
        try:
            infos = socket.getaddrinfo(
                host, parsed.port or (443 if parsed.scheme == "https" else 80)
            )
        except socket.gaierror as exc:
            raise AppError(
                code="URL_UNREACHABLE",
                message=f"Could not resolve hostname '{host}': {exc}",
                status_code=502,
            ) from exc

        for info in infos:
            resolved_ip = str(info[4][0])
            if _is_disallowed_ip(resolved_ip):
                raise AppError(
                    code="UNSAFE_URL_BLOCKED",
                    message=(
                        f"Host '{host}' resolved to private/local address '{resolved_ip}', "
                        "which is blocked."
                    ),
                    status_code=400,
                ) from None

    return candidate


def classify_url_source(url: str) -> tuple[str, str]:
    """Return (resource_type, source_priority) prioritizing official Microsoft/Azure docs."""
    parsed = urlparse(url)
    host = (parsed.hostname or "").lower()
    path = (parsed.path or "").lower()

    if "learn.microsoft.com" in host or "docs.microsoft.com" in host:
        if "study-guides" in path or "credentials/certifications" in path:
            return "microsoft_learn", "official_skills_outline"
        return "microsoft_learn", "microsoft_learn"
    if "azure.microsoft.com" in host:
        return "url", "azure_docs"
    return "url", "user_provided"


def load_file_document(
    file_path: Path,
    *,
    original_filename: str,
    mime_type: str = "",
    requested_type: str | None = None,
    title: str | None = None,
) -> LoadedDocument:
    """Load and normalize a supported file (.pdf, .docx, .txt, .md, .markdown)."""
    ext = Path(original_filename or file_path.name).suffix.lower()
    if ext not in SUPPORTED_EXTENSIONS:
        raise AppError(
            code="UNSUPPORTED_FILE_TYPE",
            message=(
                f"Unsupported file type '{ext or 'unknown'}'. Supported formats are: "
                "PDF (.pdf), Word (.docx), Text (.txt), and Markdown (.md, .markdown)."
            ),
            status_code=400,
        )

    if ext == ".pdf":
        doc = extract_pdf_document(file_path, title=title)
        if requested_type == "exam_template":
            doc.resource_type = "exam_template"
        return doc

    if ext == ".docx":
        doc = extract_docx_document(file_path, title=title)
        if requested_type == "exam_template":
            doc.resource_type = "exam_template"
        return doc

    # TXT or Markdown
    raw_bytes = file_path.read_bytes()
    decoded = raw_bytes.decode("utf-8", errors="replace")
    cleaned = clean_extracted_text(decoded)
    if not cleaned:
        raise AppError(
            code="EMPTY_RESOURCE",
            message=f"No readable text was found in '{original_filename}'.",
            status_code=400,
        )

    headings = extract_headings_from_markdown(cleaned)
    resolved_type = (
        "exam_template"
        if requested_type == "exam_template"
        else ("markdown" if ext in (".md", ".markdown") else "text")
    )
    doc_title = title or (headings[0] if headings else Path(original_filename).stem)
    return LoadedDocument(
        resource_type=resolved_type,
        title=doc_title[:260],
        raw_text=cleaned,
        pages=[
            ExtractedPage(
                page_number=1,
                text=cleaned,
                headings=headings,
                has_tables=("| --- |" in cleaned or ("| " in cleaned and " |" in cleaned)),
                has_code=has_code_or_table_content(cleaned),
            )
        ],
        headings=headings,
        page_count=1,
        detected_commands=extract_commands_from_text(cleaned),
    )


def fetch_controlled_url(
    url: str, *, title: str | None = None, timeout: float = 20.0
) -> LoadedDocument:
    """Safely fetch a single explicitly user-provided URL with redirect & private-IP validation."""
    current_url = validate_public_url(url)
    headers = {
        "User-Agent": "CrackLab-LocalStudyClient/1.0 (+local-personal-study)",
        "Accept": "text/html, text/markdown, text/plain;q=0.9, */*;q=0.1",
    }

    resp: httpx.Response | None = None
    try:
        with httpx.Client(timeout=timeout, follow_redirects=False) as client:
            for _hop in range(MAX_REDIRECT_HOPS + 1):
                resp = client.get(current_url, headers=headers)
                if resp.status_code in (301, 302, 303, 307, 308):
                    location = resp.headers.get("location")
                    if not location:
                        raise AppError(
                            code="URL_REDIRECT_INVALID",
                            message=f"Redirect response from '{current_url}' lacked a Location header.",
                            status_code=502,
                        )
                    next_url = urljoin(current_url, location)
                    current_url = validate_public_url(next_url)
                    continue
                break
            else:
                raise AppError(
                    code="URL_TOO_MANY_REDIRECTS",
                    message=f"Exceeded maximum redirect limit ({MAX_REDIRECT_HOPS}) for '{url}'.",
                    status_code=502,
                )
    except AppError:
        raise
    except httpx.TimeoutException as exc:
        raise AppError(
            code="URL_TIMEOUT",
            message=f"Timed out fetching '{current_url}' after {timeout}s.",
            status_code=504,
        ) from exc
    except httpx.HTTPError as exc:
        raise AppError(
            code="URL_FETCH_FAILED",
            message=f"Could not fetch URL '{current_url}': {exc}",
            status_code=502,
        ) from exc

    assert resp is not None
    if resp.status_code >= 400:
        raise AppError(
            code="URL_INACCESSIBLE",
            message=f"URL '{current_url}' returned HTTP {resp.status_code} ({resp.reason_phrase}).",
            status_code=502,
        )

    if len(resp.content) > MAX_URL_RESPONSE_BYTES:
        raise AppError(
            code="URL_CONTENT_TOO_LARGE",
            message=f"URL response exceeded maximum size limit ({MAX_URL_RESPONSE_BYTES // (1024 * 1024)} MB).",
            status_code=413,
        )

    content_type = (resp.headers.get("content-type") or "").lower()
    if "text/plain" in content_type or "text/markdown" in content_type:
        cleaned = clean_extracted_text(resp.text)
        headings = extract_headings_from_markdown(cleaned)
        extracted_title = (
            headings[0]
            if headings
            else (urlparse(current_url).path.rsplit("/", 1)[-1] or current_url)
        )
    else:
        extracted_title, cleaned, headings = extract_html_structured_text(resp.text)

    if not cleaned.strip():
        raise AppError(
            code="EMPTY_URL_CONTENT",
            message=f"No readable documentation text could be extracted from '{current_url}'.",
            status_code=400,
        )

    resource_type, source_priority = classify_url_source(current_url)
    return LoadedDocument(
        resource_type=resource_type,
        title=(title or extracted_title)[:260],
        raw_text=cleaned,
        pages=[
            ExtractedPage(
                page_number=None,
                text=cleaned,
                headings=headings,
                has_tables=("| --- |" in cleaned),
                has_code=has_code_or_table_content(cleaned),
            )
        ],
        headings=headings,
        page_count=None,
        source_url=current_url,
        source_priority=source_priority,
        detected_commands=extract_commands_from_text(cleaned),
    )
