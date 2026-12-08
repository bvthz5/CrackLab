"""Learning resource ingestion & management routes: PDF, DOCX, TXT, MD, and controlled URLs."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.db.session import get_db
from app.models.resources import Resource
from app.notes_engine.resource_service import (
    delete_resource,
    get_resource_detail,
    ingest_multiple_files,
    ingest_text_resource,
    ingest_uploaded_file,
    ingest_url_resource,
    process_or_reprocess_resource,
)
from app.schemas.api import (
    ResourceBatchUploadResponse,
    ResourceChunkRead,
    ResourceFileRead,
    ResourceJobRead,
    ResourceRead,
    ResourceSourceRead,
    ResourceStatusRead,
    ResourceTextCreate,
    ResourceUrlCreate,
)

router = APIRouter(prefix="/resources", tags=["Learning Resources"])


def _serialize_resource(res: Resource) -> ResourceRead:
    latest_job = res.processing_jobs[0] if res.processing_jobs else None
    return ResourceRead(
        id=res.id,
        certification_id=res.certification_id,
        domain_id=res.domain_id,
        topic_label=res.topic_label,
        title=res.title,
        description=res.description,
        resource_type=res.resource_type,
        source_url=res.source_url,
        source_version=res.source_version,
        content_checksum=res.content_checksum,
        extracted_headings=res.extracted_headings or [],
        processing_status=res.processing_status,
        error_message=res.error_message,
        retrieved_at=res.retrieved_at,
        last_verified_at=res.last_verified_at,
        source_updated_at=res.source_updated_at,
        created_at=res.created_at,
        chunk_count=len(res.chunks),
        files=[ResourceFileRead.model_validate(f) for f in res.files],
        sources=[ResourceSourceRead.model_validate(s) for s in res.sources],
        latest_job=ResourceJobRead.model_validate(latest_job) if latest_job else None,
    )


@router.get("", response_model=list[ResourceRead])
def list_resources(
    certification_id: UUID | None = Query(default=None),
    domain_id: UUID | None = Query(default=None),
    resource_type: str | None = Query(default=None),
    processing_status: str | None = Query(default=None),
    q: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[ResourceRead]:
    stmt = (
        select(Resource)
        .options(
            selectinload(Resource.chunks),
            selectinload(Resource.files),
            selectinload(Resource.sources),
            selectinload(Resource.processing_jobs),
        )
        .order_by(Resource.created_at.desc())
    )
    if certification_id is not None:
        stmt = stmt.where(Resource.certification_id == certification_id)
    if domain_id is not None:
        stmt = stmt.where(Resource.domain_id == domain_id)
    if resource_type is not None:
        stmt = stmt.where(Resource.resource_type == resource_type)
    if processing_status is not None:
        stmt = stmt.where(Resource.processing_status == processing_status)
    if q and q.strip():
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(
            Resource.title.ilike(pattern)
            | Resource.description.ilike(pattern)
            | Resource.topic_label.ilike(pattern)
        )
    return [_serialize_resource(r) for r in db.scalars(stmt).all()]


@router.get("/{resource_id}", response_model=ResourceRead)
def get_resource(resource_id: UUID, db: Session = Depends(get_db)) -> ResourceRead:
    return _serialize_resource(get_resource_detail(db, resource_id))


@router.post("/upload", response_model=ResourceRead, status_code=status.HTTP_201_CREATED)
async def upload_resource_file(
    file: UploadFile = File(...),
    title: str | None = Form(default=None),
    description: str = Form(default=""),
    resource_type: str = Form(default="pdf"),
    certification_id: UUID | None = Form(default=None),
    domain_id: UUID | None = Form(default=None),
    topic_label: str = Form(default=""),
    source_version: str = Form(default="1.0"),
    db: Session = Depends(get_db),
) -> ResourceRead:
    """Upload a single PDF, DOCX, TXT, or Markdown study resource."""
    content = await file.read()
    res = ingest_uploaded_file(
        db,
        filename=file.filename or "upload.txt",
        content_bytes=content,
        mime_type=file.content_type or "application/octet-stream",
        title=title,
        description=description,
        resource_type=resource_type,
        certification_id=certification_id,
        domain_id=domain_id,
        topic_label=topic_label,
        source_version=source_version,
    )
    return _serialize_resource(res)


@router.post(
    "/upload-batch",
    response_model=ResourceBatchUploadResponse,
    status_code=status.HTTP_201_CREATED,
)
async def upload_multiple_resource_files(
    files: list[UploadFile] = File(...),
    description: str = Form(default=""),
    resource_type: str = Form(default="pdf"),
    certification_id: UUID | None = Form(default=None),
    domain_id: UUID | None = Form(default=None),
    topic_label: str = Form(default=""),
    db: Session = Depends(get_db),
) -> ResourceBatchUploadResponse:
    """Upload multiple PDF, DOCX, TXT, or Markdown files in one controlled batch."""
    loaded: list[tuple[str, bytes, str]] = []
    for f in files:
        loaded.append(
            (
                f.filename or "upload.txt",
                await f.read(),
                f.content_type or "application/octet-stream",
            )
        )
    outcome = ingest_multiple_files(
        db,
        files=loaded,
        certification_id=certification_id,
        domain_id=domain_id,
        resource_type=resource_type,
        description=description,
        topic_label=topic_label,
    )
    return ResourceBatchUploadResponse(
        uploaded=[_serialize_resource(r) for r in outcome["uploaded"]],
        duplicates=outcome["duplicates"],
        failed=outcome["failed"],
    )


@router.post("/text", response_model=ResourceRead, status_code=status.HTTP_201_CREATED)
def create_text_resource(
    payload: ResourceTextCreate,
    db: Session = Depends(get_db),
) -> ResourceRead:
    res = ingest_text_resource(
        db,
        title=payload.title,
        raw_text=payload.raw_text,
        description=payload.description,
        resource_type=payload.resource_type,
        certification_id=payload.certification_id,
        domain_id=payload.domain_id,
        topic_label=payload.topic_label,
        source_url=payload.source_url,
        source_version=payload.source_version,
    )
    return _serialize_resource(res)


@router.post("/url", response_model=ResourceRead, status_code=status.HTTP_201_CREATED)
def create_url_resource(
    payload: ResourceUrlCreate,
    db: Session = Depends(get_db),
) -> ResourceRead:
    res = ingest_url_resource(
        db,
        url=payload.url,
        title=payload.title,
        description=payload.description,
        certification_id=payload.certification_id,
        domain_id=payload.domain_id,
        topic_label=payload.topic_label,
    )
    return _serialize_resource(res)


@router.post("/{resource_id}/process", response_model=ResourceRead)
def process_resource(
    resource_id: UUID,
    refresh_url: bool = Query(default=False),
    db: Session = Depends(get_db),
) -> ResourceRead:
    """Process or reprocess a resource (and retry failed jobs or refresh a URL)."""
    res = process_or_reprocess_resource(db, resource_id, refresh_url=refresh_url)
    return _serialize_resource(res)


@router.post("/{resource_id}/reprocess", response_model=ResourceRead)
def trigger_reprocess(
    resource_id: UUID,
    refresh_url: bool = Query(default=False),
    db: Session = Depends(get_db),
) -> ResourceRead:
    """Backward-compatible alias for POST /api/resources/{id}/process."""
    res = process_or_reprocess_resource(db, resource_id, refresh_url=refresh_url)
    return _serialize_resource(res)


@router.get("/{resource_id}/status", response_model=ResourceStatusRead)
def get_resource_status(resource_id: UUID, db: Session = Depends(get_db)) -> ResourceStatusRead:
    res = get_resource_detail(db, resource_id)
    return ResourceStatusRead(
        resource_id=res.id,
        title=res.title,
        processing_status=res.processing_status,
        error_message=res.error_message,
        source_version=res.source_version,
        chunk_count=len(res.chunks),
        retrieved_at=res.retrieved_at,
        last_verified_at=res.last_verified_at,
        jobs=[ResourceJobRead.model_validate(j) for j in res.processing_jobs],
    )


@router.get("/{resource_id}/chunks", response_model=list[ResourceChunkRead])
def get_resource_chunks(
    resource_id: UUID,
    db: Session = Depends(get_db),
) -> list[ResourceChunkRead]:
    res = get_resource_detail(db, resource_id)
    return [ResourceChunkRead.model_validate(c) for c in res.chunks]


@router.delete("/{resource_id}")
def remove_resource(resource_id: UUID, db: Session = Depends(get_db)) -> dict[str, str]:
    return delete_resource(db, resource_id)
