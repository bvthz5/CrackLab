"""Backward-compatible facade re-exporting CrackLab's modular Notes Engine resource services."""

from app.notes_engine.chunking import chunk_structured_text
from app.notes_engine.pdf_extractor import extract_pdf_text
from app.notes_engine.resource_service import (
    delete_resource,
    get_resource_detail,
    ingest_multiple_files,
    ingest_text_resource,
    ingest_uploaded_file,
    ingest_url_resource,
)
from app.notes_engine.resource_service import (
    process_or_reprocess_resource as reprocess_resource,
)
from app.notes_engine.text_processor import extract_html_structured_text, sha256_text

__all__ = [
    "chunk_structured_text",
    "delete_resource",
    "extract_html_structured_text",
    "extract_pdf_text",
    "get_resource_detail",
    "ingest_multiple_files",
    "ingest_text_resource",
    "ingest_uploaded_file",
    "ingest_url_resource",
    "reprocess_resource",
    "sha256_text",
]
