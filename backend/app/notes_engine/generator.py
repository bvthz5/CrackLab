"""Backward-compatible single-call Notes generator facade alongside Phase 3 sequential generator."""

from __future__ import annotations

from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.ai.ollama_client import OllamaClient
from app.ai.prompts import NOTES_SYSTEM_PROMPT
from app.core.exceptions import NotFoundError
from app.models.certifications import Certification, ExamDomain, ExamSubtopic, ExamTopic
from app.models.resources import Note, NoteRevisionRecord, NoteSection
from app.notes_engine.notes_generator import _slugify, _unique_slug
from app.notes_engine.notes_validator import (
    CANONICAL_NOTE_SECTIONS,
    GeneratedNotePayload,
    GeneratedNoteSection,
    normalize_section_key,
)
from app.notes_engine.source_tracker import (
    gather_grounded_source_context,
    sync_note_section_sources,
)

__all__ = [
    "CANONICAL_NOTE_SECTIONS",
    "GeneratedNotePayload",
    "GeneratedNoteSection",
    "generate_structured_note",
]


def generate_structured_note(
    db: Session,
    *,
    certification_id: UUID,
    topic_title: str,
    domain_id: UUID | None = None,
    topic_id: UUID | None = None,
    subtopic_id: UUID | None = None,
    resource_ids: list[UUID] | None = None,
    existing_note_id: UUID | None = None,
    ai_client: OllamaClient | None = None,
) -> Note:
    """Single-call structured Note generation preserved for compatibility with existing tests."""
    cert = db.get(Certification, certification_id)
    if cert is None:
        raise NotFoundError(code="CERTIFICATION_NOT_FOUND", message="Certification not found.")

    domain = db.get(ExamDomain, domain_id) if domain_id else None
    topic = db.get(ExamTopic, topic_id) if topic_id else None
    subtopic = db.get(ExamSubtopic, subtopic_id) if subtopic_id else None

    effective_topic = (
        topic_title.strip()
        or (subtopic.name if subtopic else "")
        or (topic.name if topic else cert.title)
    )
    context_pkg = gather_grounded_source_context(
        db,
        certification_id=certification_id,
        domain_id=domain_id,
        resource_ids=resource_ids,
        topic_query=effective_topic,
    )

    section_spec = "\n".join(f"- {k}: {h}" for k, h in CANONICAL_NOTE_SECTIONS)
    user_prompt = f"""Generate deep, exam-ready technical study notes for:
Certification: {cert.code} — {cert.title}
Domain: {domain.name if domain else "General"}
Topic: {effective_topic}
Subtopic: {subtopic.name if subtopic else "All subtopics"}

Use canonical section keys where supported by the source material:
{section_spec}

SOURCE EXCERPTS:
{context_pkg.prompt_context}

Ground facts in the source excerpts where available. Clearly flag inferred/supplementary explanations with `is_source_supported: false` and explain in `source_notes`."""

    client = ai_client or OllamaClient()
    generated = client.generate_structured(
        system_prompt=NOTES_SYSTEM_PROMPT,
        user_prompt=user_prompt,
        response_model=GeneratedNotePayload,
    )

    if existing_note_id is not None:
        note = db.get(Note, existing_note_id)
        if note is None:
            raise NotFoundError(code="NOTE_NOT_FOUND", message="Note not found for regeneration.")
        note.title = generated.title
        note.summary = generated.summary
        note.source_references = context_pkg.source_references
        note.generated_by_model = client.model
        for old_sec in list(note.sections):
            db.delete(old_sec)
        for old_src in list(note.note_sources):
            db.delete(old_src)
        db.flush()
    else:
        note = Note(
            certification_id=certification_id,
            domain_id=domain_id,
            topic_id=topic_id,
            subtopic_id=subtopic_id,
            slug=_unique_slug(db, f"{cert.code}-{generated.title}"),
            title=generated.title,
            summary=generated.summary,
            source_references=context_pkg.source_references,
            generated_by_model=client.model,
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

    seen_keys: set[str] = set()
    for idx, sec in enumerate(generated.sections, start=1):
        key = normalize_section_key(sec.section_key) or _slugify(sec.section_key).replace("-", "_")
        if key in seen_keys:
            key = f"{key}_{idx}"
        seen_keys.add(key)
        grounding = (
            sec.grounding_type
            if sec.is_source_supported
            else (
                "needs_verification"
                if sec.grounding_type == "directly_supported"
                else sec.grounding_type
            )
        )
        section_obj = NoteSection(
            note_id=note.id,
            section_key=key,
            heading=sec.heading[:180],
            content_markdown=sec.content_markdown,
            is_source_supported=sec.is_source_supported,
            grounding_type=grounding,
            source_notes=sec.source_notes,
            missing_info_notes=sec.missing_info_notes,
            sort_order=idx,
        )
        db.add(section_obj)
        db.flush()
        sync_note_section_sources(
            db,
            note=note,
            section=section_obj,
            cited_refs=sec.cited_chunk_refs,
            context_pkg=context_pkg,
            grounding_type=grounding,
        )

    db.commit()
    loaded = db.scalars(
        select(Note)
        .where(Note.id == note.id)
        .options(selectinload(Note.sections), selectinload(Note.note_sources))
    ).first()
    assert loaded is not None
    return loaded
