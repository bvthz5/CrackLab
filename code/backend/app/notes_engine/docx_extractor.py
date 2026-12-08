"""Pure-Python OOXML (.docx) extractor preserving headings, lists, code blocks, tables, and pages.

Implemented using Python's standard library (`zipfile` + `xml.etree.ElementTree`) so it requires
zero native DLL extensions and runs reliably on Windows 11 with Application Control enabled.
"""

from __future__ import annotations

import re
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

from app.core.exceptions import AppError
from app.notes_engine.text_processor import (
    ExtractedPage,
    LoadedDocument,
    clean_extracted_text,
    extract_commands_from_text,
    extract_headings_from_markdown,
    has_code_or_table_content,
)

W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
W_PREFIX = f"{{{W_NS}}}"
HEADING_STYLE_RE = re.compile(r"^heading\s*([1-6])$", re.IGNORECASE)
CODE_FONT_HINTS = ("consolas", "courier", "cascadia", "fira code", "jetbrains", "monaco", "menlo")


def _tag(local: str) -> str:
    return f"{W_PREFIX}{local}"


def _attr(elem: ET.Element, local: str) -> str:
    return elem.attrib.get(f"{W_PREFIX}{local}", "")


def _extract_paragraph_text(p_elem: ET.Element) -> tuple[str, bool, bool]:
    """Return (paragraph_text, has_page_break, is_monospace_code)."""
    parts: list[str] = []
    has_page_break = False
    total_runs = 0
    code_runs = 0

    for node in p_elem.iter():
        tag = node.tag
        if tag == _tag("t") and node.text:
            parts.append(node.text)
        elif tag == _tag("tab"):
            parts.append("    ")
        elif tag == _tag("br"):
            br_type = _attr(node, "type")
            if br_type == "page":
                has_page_break = True
            else:
                parts.append("\n")
        elif tag == _tag("lastRenderedPageBreak"):
            has_page_break = True
        elif tag == _tag("r"):
            total_runs += 1
            rpr = node.find(_tag("rPr"))
            if rpr is not None:
                rstyle = rpr.find(_tag("rStyle"))
                rfonts = rpr.find(_tag("rFonts"))
                style_val = _attr(rstyle, "val").lower() if rstyle is not None else ""
                font_vals = (
                    " ".join(
                        [
                            _attr(rfonts, "ascii"),
                            _attr(rfonts, "hAnsi"),
                            _attr(rfonts, "cs"),
                        ]
                    ).lower()
                    if rfonts is not None
                    else ""
                )
                if "code" in style_val or any(hint in font_vals for hint in CODE_FONT_HINTS):
                    code_runs += 1

    text = "".join(parts).strip()
    is_code = total_runs > 0 and code_runs == total_runs
    return text, has_page_break, is_code


def _paragraph_heading_level(p_elem: ET.Element) -> int | None:
    ppr = p_elem.find(_tag("pPr"))
    if ppr is None:
        return None

    pstyle = ppr.find(_tag("pStyle"))
    if pstyle is not None:
        style_val = _attr(pstyle, "val").strip()
        lowered = style_val.lower()
        if lowered == "title":
            return 1
        if lowered == "subtitle":
            return 2
        m = HEADING_STYLE_RE.match(style_val)
        if m:
            return min(4, int(m.group(1)))

    outline = ppr.find(_tag("outlineLvl"))
    if outline is not None:
        raw_lvl = _attr(outline, "val")
        if raw_lvl.isdigit():
            lvl = int(raw_lvl) + 1
            if 1 <= lvl <= 4:
                return lvl
    return None


def _is_list_paragraph(p_elem: ET.Element) -> bool:
    ppr = p_elem.find(_tag("pPr"))
    if ppr is None:
        return False
    if ppr.find(_tag("numPr")) is not None:
        return True
    pstyle = ppr.find(_tag("pStyle"))
    return bool(pstyle is not None and "list" in _attr(pstyle, "val").lower())


def _is_code_style_paragraph(p_elem: ET.Element) -> bool:
    ppr = p_elem.find(_tag("pPr"))
    if ppr is None:
        return False
    pstyle = ppr.find(_tag("pStyle"))
    return bool(pstyle is not None and "code" in _attr(pstyle, "val").lower())


def _extract_table_markdown(tbl_elem: ET.Element) -> str:
    rows: list[list[str]] = []
    for tr in tbl_elem.findall(_tag("tr")):
        cells: list[str] = []
        for tc in tr.findall(_tag("tc")):
            cell_paras: list[str] = []
            for p in tc.findall(_tag("p")):
                ptext, _, _ = _extract_paragraph_text(p)
                if ptext:
                    cell_paras.append(ptext.replace("\n", " "))
            cells.append(" ".join(cell_paras).replace("|", "\\|").strip())
        if any(cells):
            rows.append(cells)

    if not rows:
        return ""
    col_count = max(len(r) for r in rows)
    lines: list[str] = []
    for idx, row in enumerate(rows):
        padded = row + [""] * (col_count - len(row))
        lines.append("| " + " | ".join(padded) + " |")
        if idx == 0:
            lines.append("| " + " | ".join(["---"] * col_count) + " |")
    return "\n".join(lines)


def extract_docx_document(file_path: Path, *, title: str | None = None) -> LoadedDocument:
    """Extract headings, paragraphs, lists, code blocks, and Markdown tables from a .docx file."""
    try:
        with zipfile.ZipFile(file_path, "r") as zf:
            if "word/document.xml" not in zf.namelist():
                raise AppError(
                    code="INVALID_DOCX",
                    message=f"File '{file_path.name}' is not a valid Word (.docx) document.",
                    status_code=400,
                )
            xml_bytes = zf.read("word/document.xml")
    except AppError:
        raise
    except (zipfile.BadZipFile, OSError, KeyError) as exc:
        raise AppError(
            code="INVALID_DOCX",
            message=f"Could not open DOCX file '{file_path.name}': {exc}",
            status_code=400,
        ) from exc

    try:
        root = ET.fromstring(xml_bytes)
    except ET.ParseError as exc:
        raise AppError(
            code="INVALID_DOCX",
            message=f"Malformed XML inside DOCX '{file_path.name}': {exc}",
            status_code=400,
        ) from exc

    body = root.find(_tag("body"))
    if body is None:
        raise AppError(
            code="EMPTY_DOCX",
            message=f"No document body found in '{file_path.name}'.",
            status_code=400,
        )

    page_blocks: list[list[str]] = [[]]
    code_buffer: list[str] = []

    def flush_code() -> None:
        if code_buffer:
            page_blocks[-1].append("```\n" + "\n".join(code_buffer) + "\n```")
            code_buffer.clear()

    for child in body:
        if child.tag == _tag("p"):
            text, has_page_break, is_mono = _extract_paragraph_text(child)
            if has_page_break and page_blocks[-1]:
                flush_code()
                page_blocks.append([])

            if not text:
                flush_code()
                continue

            heading_lvl = _paragraph_heading_level(child)
            if heading_lvl is not None:
                flush_code()
                page_blocks[-1].append(f"{'#' * heading_lvl} {text}")
            elif _is_code_style_paragraph(child) or is_mono:
                code_buffer.append(text)
            elif _is_list_paragraph(child):
                flush_code()
                page_blocks[-1].append(f"- {text}")
            else:
                flush_code()
                page_blocks[-1].append(text)

        elif child.tag == _tag("tbl"):
            flush_code()
            table_md = _extract_table_markdown(child)
            if table_md:
                page_blocks[-1].append(table_md)

    flush_code()

    pages: list[ExtractedPage] = []
    all_headings: list[str] = []
    combined_parts: list[str] = []

    for idx, blocks in enumerate(page_blocks, start=1):
        cleaned = clean_extracted_text("\n\n".join(blocks))
        if not cleaned:
            continue
        p_headings = extract_headings_from_markdown(cleaned)
        all_headings.extend(p_headings)
        pages.append(
            ExtractedPage(
                page_number=idx,
                text=cleaned,
                headings=p_headings,
                has_tables=("| --- |" in cleaned),
                has_code=has_code_or_table_content(cleaned),
            )
        )
        combined_parts.append(cleaned)

    raw_text = "\n\n".join(combined_parts).strip()
    if not raw_text:
        raise AppError(
            code="EMPTY_DOCX",
            message=f"No extractable text found in DOCX file '{file_path.name}'.",
            status_code=400,
        )

    doc_title = title or (all_headings[0] if all_headings else file_path.stem)
    return LoadedDocument(
        resource_type="docx",
        title=doc_title[:260],
        raw_text=raw_text,
        pages=pages,
        headings=all_headings,
        page_count=len(pages),
        detected_commands=extract_commands_from_text(raw_text),
    )
