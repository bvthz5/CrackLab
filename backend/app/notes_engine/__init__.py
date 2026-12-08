"""CrackLab Phase 3 Notes & Learning Resource Engine."""

from app.notes_engine.chunking import ChunkDraft, chunk_pages, chunk_structured_text
from app.notes_engine.document_loader import (
    SUPPORTED_EXTENSIONS,
    fetch_controlled_url,
    load_file_document,
    validate_public_url,
)
from app.notes_engine.docx_extractor import extract_docx_document
from app.notes_engine.notes_generator import generate_grounded_note, regenerate_note_sections
from app.notes_engine.notes_validator import CANONICAL_NOTE_SECTIONS, CANONICAL_SECTION_MAP
from app.notes_engine.pdf_extractor import extract_pdf_document
from app.notes_engine.resource_service import (
    delete_resource,
    get_resource_detail,
    ingest_multiple_files,
    ingest_text_resource,
    ingest_uploaded_file,
    ingest_url_resource,
    process_or_reprocess_resource,
)
from app.notes_engine.source_tracker import gather_grounded_source_context, get_knowledge_bundle

__all__ = [
    "CANONICAL_NOTE_SECTIONS",
    "CANONICAL_SECTION_MAP",
    "SUPPORTED_EXTENSIONS",
    "ChunkDraft",
    "chunk_pages",
    "chunk_structured_text",
    "delete_resource",
    "extract_docx_document",
    "extract_pdf_document",
    "fetch_controlled_url",
    "gather_grounded_source_context",
    "generate_grounded_note",
    "get_knowledge_bundle",
    "get_resource_detail",
    "ingest_multiple_files",
    "ingest_text_resource",
    "ingest_uploaded_file",
    "ingest_url_resource",
    "load_file_document",
    "process_or_reprocess_resource",
    "regenerate_note_sections",
    "validate_public_url",
]
