"""Learning resource management service: multi-format upload, URL ingestion, jobs, and cleanup."""

from __future__ import annotations

import logging
import re
from datetime import UTC, datetime
from pathlib import Path
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.config import UPLOADS_DIR
from app.core.exceptions import AppError, ConflictError, NotFoundError
from app.models.resources import (
    Resource,
    ResourceChunk,
    ResourceFile,
    ResourceProcessingJob,
    ResourceSource,
)
from app.notes_engine.chunking import chunk_pages
from app.notes_engine.document_loader import fetch_controlled_url, load_file_document
from app.notes_engine.text_processor import (
    ExtractedPage,
    LoadedDocument,
    clean_extracted_text,
    extract_headings_from_markdown,
    has_code_or_table_content,
    sha256_bytes,
    sha256_text,
)

logger = logging.getLogger("cracklab.notes.resources")


def _bump_version(version_str: str) -> str:
    """Increment a minor version tag (e.g. '1.0' -> '1.1')."""
    parts = version_str.strip().split(".")
    if len(parts) == 2 and parts[0].isdigit() and parts[1].isdigit():
        return f"{parts[0]}.{int(parts[1]) + 1}"
    return f"{version_str}.1"


def _persist_document_chunks(
    db: Session,
    *,
    resource: Resource,
    doc: LoadedDocument,
    job_type: str = "ingest",
) -> ResourceProcessingJob:
    """Chunk a LoadedDocument and record full ResourceProcessingJob telemetry."""
    job = ResourceProcessingJob(
        resource_id=resource.id,
        job_type=job_type,
        status="running",
        started_at=datetime.now(UTC),
    )
    db.add(job)
    db.flush()

    try:
        chunk_drafts, headings = chunk_pages(doc.pages)
        # Clear previous chunks cleanly on reprocess without deleting the resource
        for existing in list(resource.chunks):
            db.delete(existing)
        db.flush()

        for draft in chunk_drafts:
            db.add(
                ResourceChunk(
                    resource_id=resource.id,
                    chunk_index=draft.chunk_index,
                    page_number=draft.page_number,
                    section_heading=draft.section_heading,
                    heading_path=draft.heading_path,
                    content_text=draft.content_text,
                    token_estimate=draft.token_estimate,
                    has_code_or_table=draft.has_code_or_table,
                    chunk_checksum=draft.chunk_checksum,
                )
            )

        now = datetime.now(UTC)
        resource.raw_text = doc.raw_text
        resource.extracted_headings = headings or doc.headings
        resource.processing_status = "completed"
        resource.error_message = None
        resource.last_verified_at = now

        job.status = "completed"
        job.chunks_created = len(chunk_drafts)
        job.completed_at = now
        db.commit()
        db.refresh(resource)
        return job
    except Exception as exc:
        now = datetime.now(UTC)
        resource.processing_status = "failed"
        resource.error_message = str(exc)
        job.status = "failed"
        job.error_message = str(exc)
        job.completed_at = now
        db.commit()
        logger.error(
            "Resource chunking job failed",
            extra={"extra_fields": {"resource_id": str(resource.id), "error": str(exc)}},
        )
        raise


def ingest_uploaded_file(
    db: Session,
    *,
    filename: str,
    content_bytes: bytes,
    mime_type: str,
    title: str | None = None,
    description: str = "",
    resource_type: str = "pdf",
    certification_id: UUID | None = None,
    domain_id: UUID | None = None,
    topic_label: str = "",
    source_version: str = "1.0",
) -> Resource:
    """Ingest a supported file (.pdf, .docx, .txt, .md/.markdown) with checksum duplicate checks."""
    if not content_bytes:
        raise AppError(code="EMPTY_FILE", message="Uploaded file is empty.", status_code=400)

    file_checksum = sha256_bytes(content_bytes)
    existing_file = db.scalars(
        select(ResourceFile).where(ResourceFile.file_checksum == file_checksum)
    ).first()
    if existing_file is not None:
        existing_res = db.get(Resource, existing_file.resource_id)
        ref_title = existing_res.title if existing_res else existing_file.original_filename
        raise ConflictError(
            code="DUPLICATE_FILE",
            message=f"Duplicate file detected (identical checksum to '{ref_title}').",
        )

    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    safe_name = re.sub(r"[^A-Za-z0-9._-]", "_", filename or "upload.txt")
    stored_path = UPLOADS_DIR / f"{file_checksum[:12]}_{safe_name}"
    stored_path.write_bytes(content_bytes)

    try:
        doc = load_file_document(
            stored_path,
            original_filename=filename,
            mime_type=mime_type,
            requested_type=resource_type,
            title=title,
        )
    except Exception:
        stored_path.unlink(missing_ok=True)
        raise

    content_checksum = sha256_text(doc.raw_text)
    duplicate = db.scalars(
        select(Resource).where(Resource.content_checksum == content_checksum)
    ).first()
    if duplicate is not None:
        stored_path.unlink(missing_ok=True)
        raise ConflictError(
            code="DUPLICATE_RESOURCE",
            message=f"Extracted text already exists as resource '{duplicate.title}' ({duplicate.id}).",
        )

    now = datetime.now(UTC)
    resource = Resource(
        certification_id=certification_id,
        domain_id=domain_id,
        topic_label=topic_label.strip(),
        title=(title or doc.title)[:260],
        description=description.strip(),
        resource_type=doc.resource_type,
        source_version=source_version.strip() or "1.0",
        content_checksum=content_checksum,
        raw_text=doc.raw_text,
        extracted_headings=doc.headings,
        processing_status="processing",
        retrieved_at=now,
        last_verified_at=now,
    )
    db.add(resource)
    db.flush()

    db.add(
        ResourceFile(
            resource_id=resource.id,
            original_filename=filename,
            stored_path=str(stored_path),
            mime_type=mime_type or "application/octet-stream",
            file_size_bytes=len(content_bytes),
            file_checksum=file_checksum,
            page_count=doc.page_count,
        )
    )
    db.add(
        ResourceSource(
            resource_id=resource.id,
            source_title=resource.title,
            source_locator=filename,
            source_priority="user_provided",
            version_tag=resource.source_version,
            last_checked_at=now,
        )
    )
    _persist_document_chunks(db, resource=resource, doc=doc, job_type="ingest_file")
    return get_resource_detail(db, resource.id)


def ingest_multiple_files(
    db: Session,
    *,
    files: list[tuple[str, bytes, str]],
    certification_id: UUID | None = None,
    domain_id: UUID | None = None,
    resource_type: str = "pdf",
    description: str = "",
    topic_label: str = "",
) -> dict[str, Any]:
    """Process multiple uploaded files sequentially, collecting uploaded, duplicate, and error results."""
    uploaded: list[Resource] = []
    duplicates: list[dict[str, str]] = []
    failed: list[dict[str, str]] = []

    for filename, content_bytes, mime_type in files:
        try:
            res = ingest_uploaded_file(
                db,
                filename=filename,
                content_bytes=content_bytes,
                mime_type=mime_type,
                description=description,
                resource_type=resource_type,
                certification_id=certification_id,
                domain_id=domain_id,
                topic_label=topic_label,
            )
            uploaded.append(res)
        except ConflictError as exc:
            db.rollback()
            duplicates.append({"filename": filename, "reason": exc.message})
        except AppError as exc:
            db.rollback()
            failed.append({"filename": filename, "code": exc.code, "reason": exc.message})
        except Exception as exc:
            db.rollback()
            failed.append({"filename": filename, "code": "INGEST_ERROR", "reason": str(exc)})

    return {"uploaded": uploaded, "duplicates": duplicates, "failed": failed}


def ingest_text_resource(
    db: Session,
    *,
    title: str,
    raw_text: str,
    description: str = "",
    resource_type: str = "text",
    certification_id: UUID | None = None,
    domain_id: UUID | None = None,
    topic_label: str = "",
    source_url: str | None = None,
    source_version: str = "1.0",
) -> Resource:
    """Ingest pasted study text, markdown notes, or exam templates."""
    cleaned = clean_extracted_text(raw_text)
    if not cleaned:
        raise AppError(code="EMPTY_RESOURCE", message="Resource text cannot be empty.")

    checksum = sha256_text(cleaned)
    duplicate = db.scalars(select(Resource).where(Resource.content_checksum == checksum)).first()
    if duplicate is not None:
        raise ConflictError(
            code="DUPLICATE_RESOURCE",
            message=f"Duplicate resource already stored: '{duplicate.title}'.",
        )

    headings = extract_headings_from_markdown(cleaned)
    doc = LoadedDocument(
        resource_type=resource_type,
        title=title[:260],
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
        source_url=source_url,
    )

    now = datetime.now(UTC)
    resource = Resource(
        certification_id=certification_id,
        domain_id=domain_id,
        topic_label=topic_label.strip(),
        title=title[:260],
        description=description.strip(),
        resource_type=resource_type,
        source_url=source_url,
        source_version=source_version.strip() or "1.0",
        content_checksum=checksum,
        raw_text=cleaned,
        extracted_headings=headings,
        processing_status="processing",
        retrieved_at=now,
        last_verified_at=now,
    )
    db.add(resource)
    db.flush()

    db.add(
        ResourceSource(
            resource_id=resource.id,
            source_title=resource.title,
            source_locator=source_url or "direct_text_input",
            source_priority="user_provided",
            version_tag=resource.source_version,
            last_checked_at=now,
        )
    )
    _persist_document_chunks(db, resource=resource, doc=doc, job_type="ingest_text")
    return get_resource_detail(db, resource.id)


def ingest_url_resource(
    db: Session,
    *,
    url: str,
    title: str | None = None,
    description: str = "",
    certification_id: UUID | None = None,
    domain_id: UUID | None = None,
    topic_label: str = "",
) -> Resource:
    """Fetch, validate, and ingest an explicitly provided documentation URL (no auto-crawling)."""
    doc = fetch_controlled_url(url, title=title)
    checksum = sha256_text(doc.raw_text)
    duplicate = db.scalars(select(Resource).where(Resource.content_checksum == checksum)).first()
    if duplicate is not None:
        raise ConflictError(
            code="DUPLICATE_RESOURCE",
            message=f"URL content already ingested under '{duplicate.title}'.",
        )

    now = datetime.now(UTC)
    resource = Resource(
        certification_id=certification_id,
        domain_id=domain_id,
        topic_label=topic_label.strip(),
        title=(title or doc.title)[:260],
        description=description.strip(),
        resource_type=doc.resource_type,
        source_url=doc.source_url or url,
        source_version="1.0",
        content_checksum=checksum,
        raw_text=doc.raw_text,
        extracted_headings=doc.headings,
        processing_status="processing",
        retrieved_at=now,
        last_verified_at=now,
    )
    db.add(resource)
    db.flush()

    db.add(
        ResourceSource(
            resource_id=resource.id,
            source_title=resource.title,
            source_locator=resource.source_url or url,
            source_priority=doc.source_priority,
            version_tag="1.0",
            last_checked_at=now,
        )
    )
    _persist_document_chunks(db, resource=resource, doc=doc, job_type="ingest_url")
    return get_resource_detail(db, resource.id)


def process_or_reprocess_resource(
    db: Session,
    resource_id: UUID,
    *,
    refresh_url: bool = False,
) -> Resource:
    """Re-extract/re-chunk a resource (or refresh URL content) and bump version on content change."""
    resource = get_resource_detail(db, resource_id)

    doc: LoadedDocument | None = None
    if refresh_url and resource.source_url:
        doc = fetch_controlled_url(resource.source_url, title=resource.title)
        new_checksum = sha256_text(doc.raw_text)
        now = datetime.now(UTC)
        if new_checksum != resource.content_checksum:
            resource.content_checksum = new_checksum
            resource.source_version = _bump_version(resource.source_version)
            resource.source_updated_at = now
        resource.retrieved_at = now
        for src in resource.sources:
            src.last_checked_at = now
            src.version_tag = resource.source_version
    elif resource.files:
        file_rec = resource.files[0]
        stored = Path(file_rec.stored_path)
        if stored.is_file():
            doc = load_file_document(
                stored,
                original_filename=file_rec.original_filename,
                mime_type=file_rec.mime_type,
                requested_type=resource.resource_type,
                title=resource.title,
            )

    if doc is None:
        cleaned = clean_extracted_text(resource.raw_text)
        headings = extract_headings_from_markdown(cleaned)
        doc = LoadedDocument(
            resource_type=resource.resource_type,
            title=resource.title,
            raw_text=cleaned,
            pages=[
                ExtractedPage(
                    page_number=1 if resource.resource_type != "url" else None,
                    text=cleaned,
                    headings=headings,
                    has_tables=("| --- |" in cleaned or ("| " in cleaned and " |" in cleaned)),
                    has_code=has_code_or_table_content(cleaned),
                )
            ],
            headings=headings,
            source_url=resource.source_url,
        )

    _persist_document_chunks(
        db,
        resource=resource,
        doc=doc,
        job_type="refresh_url" if refresh_url else "reprocess",
    )
    return get_resource_detail(db, resource.id)


def get_resource_detail(db: Session, resource_id: UUID) -> Resource:
    res = db.scalars(
        select(Resource)
        .where(Resource.id == resource_id)
        .options(
            selectinload(Resource.chunks),
            selectinload(Resource.files),
            selectinload(Resource.sources),
            selectinload(Resource.processing_jobs),
        )
    ).first()
    if res is None:
        raise NotFoundError(code="RESOURCE_NOT_FOUND", message="Learning resource not found.")
    return res


def delete_resource(db: Session, resource_id: UUID) -> dict[str, str]:
    """Delete a learning resource, its chunks/jobs/files, and remove stored disk files cleanly."""
    resource = get_resource_detail(db, resource_id)
    stored_paths = [Path(f.stored_path) for f in resource.files if f.stored_path]
    title = resource.title

    db.delete(resource)
    db.commit()

    for path in stored_paths:
        try:
            path.unlink(missing_ok=True)
        except OSError:
            logger.warning(
                "Failed to remove uploaded file from disk during resource delete",
                extra={"extra_fields": {"path": str(path)}},
            )

    return {"status": "deleted", "resource_id": str(resource_id), "title": title}
