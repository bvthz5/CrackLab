"""Text cleaning, structural normalization, HTML extraction, and command/table detection."""

from __future__ import annotations

import hashlib
import re
from dataclasses import dataclass, field

from bs4 import BeautifulSoup

HEADING_LINE_RE = re.compile(r"^(#{1,4})\s+(.+)$")
CONTROL_CHAR_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
HYPHEN_LINEBREAK_RE = re.compile(r"(?<=[A-Za-z])-\n(?=[a-z])")
MULTI_BLANK_RE = re.compile(r"\n{3,}")
PAGE_MARKER_RE = re.compile(r"^\s*(?:page\s+\d+(?:\s+of\s+\d+)?|\d+\s*/\s*\d+)\s*$", re.IGNORECASE)
CLI_COMMAND_RE = re.compile(
    r"^\s*(?:az\s+[a-z0-9-]+|(?:Get|Set|New|Remove|Update|Connect|Register|Invoke|Grant)-Az[A-Za-z0-9]+|kubectl\s+|docker\s+|terraform\s+|bicep\s+|helm\s+|git\s+)",
    re.MULTILINE,
)


@dataclass(slots=True)
class ExtractedPage:
    """Single logical page extracted from a document (PDF/DOCX/text/web)."""

    page_number: int | None
    text: str
    headings: list[str] = field(default_factory=list)
    has_tables: bool = False
    has_code: bool = False


@dataclass(slots=True)
class LoadedDocument:
    """Normalized document output produced by PDF, DOCX, TXT, Markdown, or URL loaders."""

    resource_type: str
    title: str
    raw_text: str
    pages: list[ExtractedPage]
    headings: list[str]
    page_count: int | None = None
    source_url: str | None = None
    source_priority: str = "user_provided"
    detected_commands: list[str] = field(default_factory=list)


def sha256_text(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def clean_extracted_text(raw: str, *, strip_page_footers: bool = False) -> str:
    """Remove control noise and excessive spacing while preserving code fences and pipe tables."""
    if not raw:
        return ""
    text = raw.replace("\r\n", "\n").replace("\r", "\n")
    text = text.replace("\ufeff", "").replace("\u00a0", " ")
    text = CONTROL_CHAR_RE.sub("", text)

    lines = text.split("\n")
    cleaned_lines: list[str] = []
    in_code_fence = False

    for line in lines:
        stripped = line.strip()
        if stripped.startswith("```"):
            in_code_fence = not in_code_fence
            cleaned_lines.append(stripped)
            continue

        if in_code_fence:
            cleaned_lines.append(line.rstrip())
            continue

        if strip_page_footers and PAGE_MARKER_RE.match(stripped):
            continue

        # Preserve pipe tables and indented code lines cleanly
        if stripped.startswith("|") and stripped.endswith("|"):
            cleaned_lines.append(stripped)
        elif line.startswith("    ") or line.startswith("\t"):
            cleaned_lines.append(line.rstrip())
        else:
            collapsed = re.sub(r"[ \t]{2,}", " ", line.strip())
            cleaned_lines.append(collapsed)

    joined = "\n".join(cleaned_lines)
    if strip_page_footers:
        joined = HYPHEN_LINEBREAK_RE.sub("", joined)
    joined = MULTI_BLANK_RE.sub("\n\n", joined)
    return joined.strip()


def extract_headings_from_markdown(text: str) -> list[str]:
    """Extract ordered Markdown headings outside fenced code blocks."""
    headings: list[str] = []
    in_code = False
    for line in text.splitlines():
        stripped = line.strip()
        if stripped.startswith("```"):
            in_code = not in_code
            continue
        if in_code:
            continue
        match = HEADING_LINE_RE.match(stripped)
        if match:
            headings.append(match.group(2).strip())
    return headings


def extract_commands_from_text(text: str, *, limit: int = 30) -> list[str]:
    """Extract unique Azure CLI, PowerShell, and DevOps command lines present in text."""
    seen: set[str] = set()
    commands: list[str] = []
    for line in text.splitlines():
        candidate = line.strip().strip("`")
        if not candidate or len(candidate) > 260:
            continue
        if CLI_COMMAND_RE.match(candidate) and candidate not in seen:
            seen.add(candidate)
            commands.append(candidate)
            if len(commands) >= limit:
                break
    return commands


def has_code_or_table_content(text: str) -> bool:
    if "```" in text:
        return True
    if "| " in text and " |" in text:
        return True
    return bool(CLI_COMMAND_RE.search(text))


def extract_html_structured_text(html: str) -> tuple[str, str, list[str]]:
    """Extract title, headings, paragraphs, code blocks, lists, and Markdown tables from HTML."""
    soup = BeautifulSoup(html, "html.parser")
    for tag in soup(["script", "style", "nav", "footer", "aside", "noscript", "iframe", "svg"]):
        tag.decompose()

    title = soup.title.string.strip() if soup.title and soup.title.string else "Web Documentation"
    main = soup.find("main") or soup.find("article") or soup.body or soup

    blocks: list[str] = []
    headings: list[str] = []

    for elem in main.find_all(["h1", "h2", "h3", "h4", "p", "pre", "table", "li"]):
        # Avoid duplicating text that is inside a table or pre already processed
        if elem.name in ("p", "li") and elem.find_parent(["table", "pre"]):
            continue

        name = elem.name
        if name in ("h1", "h2", "h3", "h4"):
            text = elem.get_text(" ", strip=True)
            if text:
                level = int(name[1])
                headings.append(text)
                blocks.append(f"{'#' * level} {text}")
        elif name == "pre":
            code_tag = elem.find("code")
            lang = ""
            if code_tag and code_tag.get("class"):
                for cls in code_tag.get("class", []):
                    if isinstance(cls, str) and cls.startswith("lang-"):
                        lang = cls.removeprefix("lang-")
                        break
                    if isinstance(cls, str) and cls.startswith("language-"):
                        lang = cls.removeprefix("language-")
                        break
            code = elem.get_text("\n", strip=True)
            if code:
                blocks.append(f"```{lang}\n{code}\n```")
        elif name == "table":
            rows: list[list[str]] = []
            for tr in elem.find_all("tr"):
                cells = [
                    c.get_text(" ", strip=True).replace("|", "\\|")
                    for c in tr.find_all(["th", "td"])
                ]
                if any(cells):
                    rows.append(cells)
            if rows:
                col_count = max(len(r) for r in rows)
                md_rows: list[str] = []
                for idx, row in enumerate(rows):
                    padded = row + [""] * (col_count - len(row))
                    md_rows.append("| " + " | ".join(padded) + " |")
                    if idx == 0:
                        md_rows.append("| " + " | ".join(["---"] * col_count) + " |")
                blocks.append("\n".join(md_rows))
        elif name == "p":
            text = elem.get_text(" ", strip=True)
            if text:
                blocks.append(text)
        elif name == "li" and elem.parent and elem.parent.name in ("ul", "ol"):
            text = elem.get_text(" ", strip=True)
            if text:
                blocks.append(f"- {text}")

    cleaned = clean_extracted_text("\n\n".join(blocks))
    return title, cleaned, headings
