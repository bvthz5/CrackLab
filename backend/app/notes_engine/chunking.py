"""Heading-aware, page-aware, code/table-preserving document chunking for 4096-token local models."""

from __future__ import annotations

from dataclasses import dataclass

from app.notes_engine.text_processor import (
    HEADING_LINE_RE,
    ExtractedPage,
    has_code_or_table_content,
    sha256_text,
)


@dataclass(slots=True)
class ChunkDraft:
    """Extracted chunk retaining page number, section heading, hierarchy path, and checksum."""

    chunk_index: int
    page_number: int | None
    section_heading: str
    heading_path: str
    content_text: str
    token_estimate: int
    has_code_or_table: bool
    chunk_checksum: str


def _split_into_atomic_blocks(section_text: str) -> list[str]:
    """Split markdown text into paragraphs while keeping fenced code blocks and tables intact."""
    lines = section_text.splitlines()
    blocks: list[str] = []
    buf: list[str] = []
    in_code = False
    in_table = False

    def flush() -> None:
        if buf:
            text = "\n".join(buf).strip()
            if text:
                blocks.append(text)
            buf.clear()

    for line in lines:
        stripped = line.strip()
        if stripped.startswith("```"):
            if not in_code:
                flush()
                in_code = True
                buf.append(line)
            else:
                buf.append(line)
                in_code = False
                flush()
            continue

        if in_code:
            buf.append(line)
            continue

        is_table_line = stripped.startswith("|") and stripped.endswith("|")
        if is_table_line:
            if not in_table:
                flush()
                in_table = True
            buf.append(line)
            continue
        if in_table:
            flush()
            in_table = False

        if not stripped:
            flush()
        else:
            buf.append(line)

    flush()
    return blocks


def chunk_pages(
    pages: list[ExtractedPage],
    *,
    max_chunk_chars: int = 1200,
    overlap_chars: int = 120,
) -> tuple[list[ChunkDraft], list[str]]:
    """Chunk extracted pages while preserving page numbers, headings, code blocks, and tables."""
    heading_stack: list[tuple[int, str]] = []
    all_headings: list[str] = []
    sections: list[tuple[int | None, str, str, str]] = []

    current_heading = "Document Overview"
    current_path = "Document Overview"

    for page in pages:
        current_lines: list[str] = []
        in_code = False
        for line in page.text.splitlines():
            stripped = line.strip()
            if stripped.startswith("```"):
                in_code = not in_code
                current_lines.append(line)
                continue

            match = HEADING_LINE_RE.match(stripped) if not in_code else None
            if match:
                if current_lines:
                    body = "\n".join(current_lines).strip()
                    if body:
                        sections.append((page.page_number, current_heading, current_path, body))
                    current_lines = []
                level = len(match.group(1))
                heading_title = match.group(2).strip()
                all_headings.append(heading_title)
                heading_stack = [h for h in heading_stack if h[0] < level]
                heading_stack.append((level, heading_title))
                current_heading = heading_title
                current_path = " > ".join(h[1] for h in heading_stack)
            else:
                current_lines.append(line)

        if current_lines:
            body = "\n".join(current_lines).strip()
            if body:
                sections.append((page.page_number, current_heading, current_path, body))

    chunks: list[ChunkDraft] = []
    chunk_index = 0

    for page_num, sec_heading, heading_path, body in sections:
        blocks = _split_into_atomic_blocks(body)
        if not blocks:
            continue

        acc: list[str] = []
        acc_len = 0

        def emit_chunk(
            parts: list[str],
            *,
            page_no: int | None = page_num,
            heading: str = sec_heading,
            path: str = heading_path,
        ) -> None:
            nonlocal chunk_index
            piece = "\n\n".join(parts).strip()
            if not piece:
                return
            chunks.append(
                ChunkDraft(
                    chunk_index=chunk_index,
                    page_number=page_no,
                    section_heading=heading[:260],
                    heading_path=path[:400],
                    content_text=piece,
                    token_estimate=max(1, int(len(piece.split()) * 1.3)),
                    has_code_or_table=has_code_or_table_content(piece),
                    chunk_checksum=sha256_text(f"{page_no}|{path}|{piece}"),
                )
            )
            chunk_index += 1

        for block in blocks:
            # Handle oversized single paragraph/block safely
            if len(block) > max_chunk_chars and not block.startswith("```"):
                if acc:
                    emit_chunk(acc)
                    acc = []
                    acc_len = 0
                start = 0
                while start < len(block):
                    end = min(len(block), start + max_chunk_chars)
                    emit_chunk([block[start:end]])
                    if end >= len(block):
                        break
                    start = max(end - overlap_chars, start + 1)
                continue

            projected = acc_len + len(block) + (2 if acc else 0)
            if acc and projected > max_chunk_chars:
                emit_chunk(acc)
                # Carry small non-code trailing context overlap if it fits
                last_block = acc[-1]
                if not last_block.startswith("```") and len(last_block) <= overlap_chars * 2:
                    acc = [last_block, block]
                    acc_len = len(last_block) + len(block) + 2
                else:
                    acc = [block]
                    acc_len = len(block)
            else:
                acc.append(block)
                acc_len = projected

        if acc:
            emit_chunk(acc)

    return chunks, all_headings


def chunk_structured_text(
    raw_text: str,
    *,
    max_chunk_chars: int = 1200,
    overlap_chars: int = 120,
    page_number: int | None = None,
) -> tuple[list[dict[str, object]], list[str]]:
    """Backward-compatible wrapper returning chunk dictionaries and extracted headings."""
    drafts, headings = chunk_pages(
        [ExtractedPage(page_number=page_number, text=raw_text)],
        max_chunk_chars=max_chunk_chars,
        overlap_chars=overlap_chars,
    )
    return (
        [
            {
                "chunk_index": d.chunk_index,
                "page_number": d.page_number,
                "section_heading": d.section_heading,
                "heading_path": d.heading_path,
                "content_text": d.content_text,
                "token_estimate": d.token_estimate,
                "has_code_or_table": d.has_code_or_table,
                "chunk_checksum": d.chunk_checksum,
            }
            for d in drafts
        ],
        headings,
    )
