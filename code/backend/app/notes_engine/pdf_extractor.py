"""Page-aware PDF text, heading, table-row, and command extractor using pypdf."""

from __future__ import annotations

import re
from pathlib import Path

from pypdf import PdfReader

from app.core.exceptions import AppError
from app.notes_engine.text_processor import (
    ExtractedPage,
    LoadedDocument,
    clean_extracted_text,
    extract_commands_from_text,
    extract_headings_from_markdown,
    has_code_or_table_content,
)

NUMBERED_HEADING_RE = re.compile(r"^(\d+(?:\.\d+){0,2})\s+([A-Z][A-Za-z0-9 ,/&():-]{3,100})$")
ALLCAPS_HEADING_RE = re.compile(r"^[A-Z][A-Z0-9 /&:-]{4,80}$")
MULTI_COL_ROW_RE = re.compile(r"\S+\s{3,}\S+")


def _structure_pdf_page_lines(raw_page: str) -> tuple[str, bool]:
    """Promote clear section headings and multi-column rows into clean Markdown."""
    lines = raw_page.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    out: list[str] = []
    has_tables = False
    table_buffer: list[list[str]] = []

    def flush_table() -> None:
        nonlocal has_tables
        if len(table_buffer) >= 2:
            col_count = max(len(r) for r in table_buffer)
            if col_count >= 2:
                has_tables = True
                for idx, row in enumerate(table_buffer):
                    padded = row + [""] * (col_count - len(row))
                    out.append("| " + " | ".join(padded) + " |")
                    if idx == 0:
                        out.append("| " + " | ".join(["---"] * col_count) + " |")
                out.append("")
                table_buffer.clear()
                return
        for row in table_buffer:
            out.append(" ".join(row))
        table_buffer.clear()

    for raw_line in lines:
        stripped = raw_line.strip()
        if not stripped:
            flush_table()
            out.append("")
            continue

        # Detect simple column-aligned tabular rows (3+ spaces separating columns)
        if MULTI_COL_ROW_RE.search(stripped) and not stripped.startswith(("az ", "Get-", "Set-")):
            cols = [
                c.strip().replace("|", "\\|") for c in re.split(r"\s{3,}", stripped) if c.strip()
            ]
            if 2 <= len(cols) <= 6 and all(len(c) <= 80 for c in cols):
                table_buffer.append(cols)
                continue

        flush_table()
        num_match = NUMBERED_HEADING_RE.match(stripped)
        if num_match:
            depth = min(4, num_match.group(1).count(".") + 2)
            out.append(f"{'#' * depth} {num_match.group(2).strip()}")
        elif ALLCAPS_HEADING_RE.match(stripped) and len(stripped.split()) <= 10:
            out.append(f"## {stripped.title()}")
        else:
            out.append(raw_line)

    flush_table()
    return "\n".join(out), has_tables


def extract_pdf_document(file_path: Path, *, title: str | None = None) -> LoadedDocument:
    """Extract structured page-by-page content from a PDF file."""
    try:
        reader = PdfReader(str(file_path))
    except Exception as exc:
        raise AppError(
            code="INVALID_PDF",
            message=f"Could not read PDF file '{file_path.name}': {exc}",
            status_code=400,
        ) from exc

    pages: list[ExtractedPage] = []
    all_headings: list[str] = []
    combined_parts: list[str] = []

    for idx, page in enumerate(reader.pages, start=1):
        try:
            raw_page = page.extract_text() or ""
        except Exception:
            raw_page = ""
        if not raw_page.strip():
            continue

        structured, has_tables = _structure_pdf_page_lines(raw_page)
        cleaned = clean_extracted_text(structured, strip_page_footers=True)
        if not cleaned:
            continue

        page_headings = extract_headings_from_markdown(cleaned)
        all_headings.extend(page_headings)
        pages.append(
            ExtractedPage(
                page_number=idx,
                text=cleaned,
                headings=page_headings,
                has_tables=has_tables or ("| --- |" in cleaned),
                has_code=has_code_or_table_content(cleaned),
            )
        )
        combined_parts.append(f"## Page {idx}\n\n{cleaned}")

    raw_text = "\n\n".join(combined_parts).strip()
    if not raw_text:
        raise AppError(
            code="EMPTY_PDF",
            message=(
                f"No extractable text found in PDF '{file_path.name}'. "
                "Scanned image-only PDFs require OCR before upload."
            ),
            status_code=400,
        )

    doc_title = title or (all_headings[0] if all_headings else file_path.stem)
    return LoadedDocument(
        resource_type="pdf",
        title=doc_title[:260],
        raw_text=raw_text,
        pages=pages,
        headings=all_headings,
        page_count=len(reader.pages),
        detected_commands=extract_commands_from_text(raw_text),
    )


def extract_pdf_text(file_path: Path) -> tuple[str, int]:
    """Backward-compatible helper returning (raw_text, page_count)."""
    doc = extract_pdf_document(file_path)
    return doc.raw_text, doc.page_count or len(doc.pages)
