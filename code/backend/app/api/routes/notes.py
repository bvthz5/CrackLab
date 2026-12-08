"""Structured Notes routes: search, filter, bookmark, edit, section regeneration, and MCQ knowledge."""

from __future__ import annotations

import re
from datetime import UTC, datetime
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Body, Depends, Query, status
from sqlalchemy import exists, select
from sqlalchemy.orm import Session, selectinload

from app.core.exceptions import NotFoundError
from app.db.session import get_db
from app.models.certifications import Certification
from app.models.resources import Note, NoteBookmark, NoteRevisionRecord, NoteSection
from app.notes_engine.notes_generator import generate_grounded_note, regenerate_note_sections
from app.notes_engine.notes_validator import CANONICAL_NOTE_SECTIONS
from app.notes_engine.source_tracker import get_knowledge_bundle
from app.schemas.api import (
    NoteBookmarkRequest,
    NoteCreateRequest,
    NoteGenerateRequest,
    NoteRead,
    NoteRegenerateRequest,
    NoteRevisionStatusRequest,
    NoteSectionRead,
    NoteSourceRead,
    NoteUpdateRequest,
)

router = APIRouter(prefix="/notes", tags=["Notes"])


def _slugify(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")[:120] or "note"


def _load_note_or_404(db: Session, note_id: UUID) -> Note:
    note = db.scalars(
        select(Note)
        .where(Note.id == note_id)
        .options(
            selectinload(Note.sections),
            selectinload(Note.note_sources),
            selectinload(Note.bookmark_record),
            selectinload(Note.revision_record),
        )
        .execution_options(populate_existing=True)
    ).first()
    if note is None:
        raise NotFoundError(code="NOTE_NOT_FOUND", message="Study note not found.")
    return note


def _serialize_note(note: Note) -> NoteRead:
    return NoteRead(
        id=note.id,
        certification_id=note.certification_id,
        domain_id=note.domain_id,
        topic_id=note.topic_id,
        subtopic_id=note.subtopic_id,
        slug=note.slug,
        title=note.title,
        summary=note.summary,
        is_bookmarked=note.is_bookmarked,
        bookmark_note=note.bookmark_record.bookmark_note if note.bookmark_record else "",
        revision_status=note.revision_status,
        revision_count=note.revision_record.revision_count if note.revision_record else 0,
        last_reviewed_at=note.revision_record.last_reviewed_at if note.revision_record else None,
        source_references=note.source_references or [],
        note_sources=[NoteSourceRead.model_validate(s) for s in note.note_sources],
        generated_by_model=note.generated_by_model,
        sections=[NoteSectionRead.model_validate(s) for s in note.sections],
        created_at=note.created_at,
        updated_at=note.updated_at,
    )


def _sync_bookmark(
    db: Session, note: Note, *, is_bookmarked: bool, bookmark_note: str = ""
) -> None:
    note.is_bookmarked = is_bookmarked
    existing = db.scalars(select(NoteBookmark).where(NoteBookmark.note_id == note.id)).first()
    if is_bookmarked:
        if existing is None:
            db.add(
                NoteBookmark(
                    note_id=note.id,
                    bookmark_note=bookmark_note.strip(),
                    bookmarked_at=datetime.now(UTC),
                )
            )
        else:
            existing.bookmark_note = bookmark_note.strip()
            existing.bookmarked_at = datetime.now(UTC)
    elif existing is not None:
        db.delete(existing)


def _sync_revision_status(
    db: Session,
    note: Note,
    *,
    revision_status: str,
    notes_memo: str | None = None,
) -> None:
    note.revision_status = revision_status
    now = datetime.now(UTC)
    existing = db.scalars(
        select(NoteRevisionRecord).where(NoteRevisionRecord.note_id == note.id)
    ).first()
    if existing is None:
        db.add(
            NoteRevisionRecord(
                note_id=note.id,
                status=revision_status,
                revision_count=1 if revision_status == "understood" else 0,
                last_reviewed_at=now,
                notes_memo=(notes_memo or "").strip(),
            )
        )
    else:
        existing.status = revision_status
        existing.revision_count = existing.revision_count + 1
        existing.last_reviewed_at = now
        if notes_memo is not None:
            existing.notes_memo = notes_memo.strip()


@router.get("/sections/catalog")
def list_canonical_sections() -> list[dict[str, str]]:
    """Return all 20 canonical CrackLab study note section definitions."""
    return [{"section_key": k, "heading": h} for k, h in CANONICAL_NOTE_SECTIONS]


@router.get("/knowledge/bundle")
def retrieve_knowledge_bundle(
    certification_id: UUID = Query(...),
    domain_id: UUID | None = Query(default=None),
    topic_id: UUID | None = Query(default=None),
    subtopic_id: UUID | None = Query(default=None),
    max_chunks: int = Query(default=20, ge=1, le=50),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Reusable structured knowledge interface prepared for Phase 4 MCQ generation."""
    return get_knowledge_bundle(
        db,
        certification_id=certification_id,
        domain_id=domain_id,
        topic_id=topic_id,
        subtopic_id=subtopic_id,
        max_chunks=max_chunks,
    )


@router.get("", response_model=list[NoteRead])
def list_notes(
    certification_id: UUID | None = Query(default=None),
    domain_id: UUID | None = Query(default=None),
    topic_id: UUID | None = Query(default=None),
    subtopic_id: UUID | None = Query(default=None),
    bookmarked_only: bool = Query(default=False),
    revision_status: str | None = Query(default=None),
    q: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[NoteRead]:
    stmt = (
        select(Note)
        .options(
            selectinload(Note.sections),
            selectinload(Note.note_sources),
            selectinload(Note.bookmark_record),
            selectinload(Note.revision_record),
        )
        .order_by(Note.is_bookmarked.desc(), Note.updated_at.desc())
    )
    if certification_id is not None:
        stmt = stmt.where(Note.certification_id == certification_id)
    if domain_id is not None:
        stmt = stmt.where(Note.domain_id == domain_id)
    if topic_id is not None:
        stmt = stmt.where(Note.topic_id == topic_id)
    if subtopic_id is not None:
        stmt = stmt.where(Note.subtopic_id == subtopic_id)
    if bookmarked_only:
        stmt = stmt.where(Note.is_bookmarked.is_(True))
    if revision_status is not None:
        stmt = stmt.where(Note.revision_status == revision_status)
    if q and q.strip():
        pattern = f"%{q.strip()}%"
        section_match = exists(
            select(NoteSection.id).where(
                NoteSection.note_id == Note.id,
                (NoteSection.heading.ilike(pattern) | NoteSection.content_markdown.ilike(pattern)),
            )
        )
        stmt = stmt.where(Note.title.ilike(pattern) | Note.summary.ilike(pattern) | section_match)
    return [_serialize_note(n) for n in db.scalars(stmt).all()]


@router.get("/{note_id}", response_model=NoteRead)
def get_note(note_id: UUID, db: Session = Depends(get_db)) -> NoteRead:
    return _serialize_note(_load_note_or_404(db, note_id))


@router.post("", response_model=NoteRead, status_code=status.HTTP_201_CREATED)
def create_note(payload: NoteCreateRequest, db: Session = Depends(get_db)) -> NoteRead:
    cert = db.get(Certification, payload.certification_id)
    if cert is None:
        raise NotFoundError(code="CERTIFICATION_NOT_FOUND", message="Certification not found.")

    base_slug = _slugify(f"{cert.code}-{payload.title}")
    slug = base_slug
    idx = 1
    while db.scalars(select(Note).where(Note.slug == slug)).first() is not None:
        idx += 1
        slug = f"{base_slug}-{idx}"

    note = Note(
        certification_id=payload.certification_id,
        domain_id=payload.domain_id,
        topic_id=payload.topic_id,
        subtopic_id=payload.subtopic_id,
        slug=slug,
        title=payload.title,
        summary=payload.summary,
        source_references=payload.source_references,
        revision_status="needs_revision",
    )
    db.add(note)
    db.flush()
    db.add(
        NoteRevisionRecord(
            note_id=note.id,
            status="needs_revision",
            revision_count=0,
            last_reviewed_at=datetime.now(UTC),
        )
    )

    for pos, sec in enumerate(payload.sections, start=1):
        db.add(
            NoteSection(
                note_id=note.id,
                section_key=sec.section_key,
                heading=sec.heading,
                content_markdown=sec.content_markdown,
                is_source_supported=sec.is_source_supported,
                grounding_type=sec.grounding_type,
                source_notes=sec.source_notes,
                missing_info_notes=sec.missing_info_notes,
                source_references=sec.source_references,
                sort_order=sec.sort_order or pos,
            )
        )
    db.commit()
    return _serialize_note(_load_note_or_404(db, note.id))


@router.post("/generate", response_model=NoteRead, status_code=status.HTTP_201_CREATED)
def generate_note_with_ai(payload: NoteGenerateRequest, db: Session = Depends(get_db)) -> NoteRead:
    """Analyze bounded learning resources and generate grounded structured notes via local Ollama."""
    note = generate_grounded_note(
        db,
        certification_id=payload.certification_id,
        topic_title=payload.topic_title,
        domain_id=payload.domain_id,
        topic_id=payload.topic_id,
        subtopic_id=payload.subtopic_id,
        resource_ids=payload.resource_ids or None,
        requested_section_keys=payload.section_keys or None,
        allow_duplicate=payload.allow_duplicate,
    )
    return _serialize_note(note)


@router.post("/{note_id}/regenerate", response_model=NoteRead)
def regenerate_note(
    note_id: UUID,
    payload: NoteRegenerateRequest | None = Body(default=None),
    db: Session = Depends(get_db),
) -> NoteRead:
    """Regenerate selected section(s) when `section_keys` is provided, or regenerate the whole note."""
    existing = _load_note_or_404(db, note_id)
    req = payload or NoteRegenerateRequest()

    if req.section_keys:
        note = regenerate_note_sections(
            db,
            note_id=existing.id,
            section_keys=req.section_keys,
            resource_ids=req.resource_ids or None,
        )
    else:
        note = generate_grounded_note(
            db,
            certification_id=existing.certification_id,
            topic_title=existing.title,
            domain_id=existing.domain_id,
            topic_id=existing.topic_id,
            subtopic_id=existing.subtopic_id,
            resource_ids=req.resource_ids or None,
            existing_note_id=existing.id,
        )
    return _serialize_note(note)


def _apply_note_updates(db: Session, note: Note, payload: NoteUpdateRequest) -> NoteRead:
    if payload.title is not None:
        note.title = payload.title
    if payload.summary is not None:
        note.summary = payload.summary
    if payload.domain_id is not None:
        note.domain_id = payload.domain_id
    if payload.topic_id is not None:
        note.topic_id = payload.topic_id
    if payload.subtopic_id is not None:
        note.subtopic_id = payload.subtopic_id
    if payload.is_bookmarked is not None:
        _sync_bookmark(
            db,
            note,
            is_bookmarked=payload.is_bookmarked,
            bookmark_note=payload.bookmark_note or "",
        )
    if payload.revision_status is not None:
        _sync_revision_status(db, note, revision_status=payload.revision_status)
    if payload.sections is not None:
        for old in list(note.sections):
            db.delete(old)
        db.flush()
        for pos, sec in enumerate(payload.sections, start=1):
            db.add(
                NoteSection(
                    note_id=note.id,
                    section_key=sec.section_key,
                    heading=sec.heading,
                    content_markdown=sec.content_markdown,
                    is_source_supported=sec.is_source_supported,
                    grounding_type=sec.grounding_type,
                    source_notes=sec.source_notes,
                    missing_info_notes=sec.missing_info_notes,
                    source_references=sec.source_references,
                    sort_order=sec.sort_order or pos,
                )
            )
    db.commit()
    return _serialize_note(_load_note_or_404(db, note.id))


@router.put("/{note_id}", response_model=NoteRead)
def replace_or_edit_note(
    note_id: UUID,
    payload: NoteUpdateRequest,
    db: Session = Depends(get_db),
) -> NoteRead:
    """Edit note title, summary, sections, bookmark, or revision status."""
    note = _load_note_or_404(db, note_id)
    return _apply_note_updates(db, note, payload)


@router.patch("/{note_id}", response_model=NoteRead)
def update_note(
    note_id: UUID,
    payload: NoteUpdateRequest,
    db: Session = Depends(get_db),
) -> NoteRead:
    """Partially update note metadata, bookmark, revision status, or sections."""
    note = _load_note_or_404(db, note_id)
    return _apply_note_updates(db, note, payload)


@router.post("/{note_id}/bookmark", response_model=NoteRead)
def toggle_or_set_bookmark(
    note_id: UUID,
    payload: NoteBookmarkRequest | None = Body(default=None),
    db: Session = Depends(get_db),
) -> NoteRead:
    """Bookmark or unbookmark a study note (persisted in both notes and note_bookmarks)."""
    note = _load_note_or_404(db, note_id)
    req = payload or NoteBookmarkRequest()
    next_state = (not note.is_bookmarked) if req.is_bookmarked is None else req.is_bookmarked
    _sync_bookmark(db, note, is_bookmarked=next_state, bookmark_note=req.bookmark_note)
    db.commit()
    return _serialize_note(_load_note_or_404(db, note.id))


@router.post("/{note_id}/revision-status", response_model=NoteRead)
def set_revision_status(
    note_id: UUID,
    payload: NoteRevisionStatusRequest,
    db: Session = Depends(get_db),
) -> NoteRead:
    """Update revision status and increment review tracking in note_revision_status."""
    note = _load_note_or_404(db, note_id)
    _sync_revision_status(
        db,
        note,
        revision_status=payload.revision_status,
        notes_memo=payload.notes_memo,
    )
    db.commit()
    return _serialize_note(_load_note_or_404(db, note.id))


@router.delete("/{note_id}")
def delete_note(note_id: UUID, db: Session = Depends(get_db)) -> dict[str, str]:
    """Delete a study note and its sections, sources, bookmark, and revision record."""
    note = _load_note_or_404(db, note_id)
    title = note.title
    db.delete(note)
    db.commit()
    return {"status": "deleted", "note_id": str(note_id), "title": title}
