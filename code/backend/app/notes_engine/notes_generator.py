"""Context-budgeted sequential Ollama Notes generator with incremental saving and section regeneration.

Designed for local Windows 11 / 16 GB RAM / CPU inference (qwen3:4b, num_ctx=4096):
- Never loads entire large documents into the context window; uses ranked bounded chunks.
- Step 1 analyzes sources to pick ONLY source-supported sections (never forces empty filler).
- Step 2 generates sections sequentially in small batches (3-4 sections/call) and persists each
  batch incrementally to PostgreSQL with normalized NoteSource provenance records.
- Supports regenerating selected sections OR an entire topic while preserving bookmarks/history.
"""

from __future__ import annotations

import logging
import re
from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.ai.ollama_client import OllamaClient
from app.core.exceptions import ConflictError, NotFoundError
from app.models.certifications import Certification, ExamDomain, ExamSubtopic, ExamTopic
from app.models.resources import Note, NoteRevisionRecord, NoteSection, NoteSource
from app.notes_engine.notes_validator import (
    CANONICAL_NOTE_SECTIONS,
    CANONICAL_ORDER_INDEX,
    CANONICAL_SECTION_MAP,
    GeneratedNoteSectionDraft,
    GeneratedSectionBatchPayload,
    SourceAnalysisPayload,
    normalize_section_key,
    validate_and_filter_generated_sections,
)
from app.notes_engine.source_tracker import (
    SourceContextPackage,
    gather_grounded_source_context,
    sync_note_section_sources,
)

logger = logging.getLogger("cracklab.notes.generator")

NOTES_ANALYSIS_SYSTEM_PROMPT = """You are a principal Microsoft Azure certification curriculum architect analyzing extracted study material.

RULES:
1. Identify the clearest title, executive summary, core technical concepts, and ONLY the canonical section keys genuinely supported by the source excerpts (plus core foundational sections: introduction, definition, purpose, how_it_works, exam_key_points, quick_revision_summary).
2. Do NOT include sections like azure_cli_commands, powershell_commands, configuration_examples, or troubleshooting unless the source excerpts contain concrete material or clear operational guidance for them.
3. Explicitly list important exam topics or details missing from the provided source material in `missing_information`.
4. Return ONLY valid JSON matching the requested schema."""

NOTES_SECTION_WRITER_SYSTEM_PROMPT = """You are a principal Microsoft Azure certification educator writing deep, crystal-clear technical study notes grounded strictly in provided source excerpts.

CRITICAL ACCURACY & GROUNDING RULES:
1. Explain every complex concept in simple, intuitive language FIRST, then dive into precise technical architecture and exam details. Never write shallow one-liners.
2. Distinguish accuracy explicitly with `grounding_type`:
   - `directly_supported`: facts taken directly from the cited source excerpts (set `is_source_supported: true` and list chunk refs like ["C1", "C2"] in `cited_chunk_refs`).
   - `additional_explanation`: clear explanatory framing expanding on source concepts (`is_source_supported: false`).
   - `inference`: logical architectural deduction not stated verbatim (`is_source_supported: false`).
   - `needs_verification`: details where supplied sources are incomplete (`is_source_supported: false`, explain gap in `missing_info_notes`).
3. NEVER invent Azure CLI flags, PowerShell cmdlets, service quotas, or unsupported limits. Only include commands grounded in sources or universally verified official Azure syntax (clearly marked if not verbatim in sources).
4. Use Markdown formatting effectively: fenced code blocks (```bash / ```powershell / ```json) for commands/configs, bullet lists for workflows/mistakes, and Markdown pipe tables (`| Aspect | Service A | Service B |`) for comparisons.
5. Return ONLY valid JSON matching the requested schema."""

SECTION_BATCH_SIZE = 1


def _slugify(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return slug[:120] or "study-note"


def _unique_slug(db: Session, base: str) -> str:
    slug = _slugify(base)
    candidate = slug
    counter = 1
    while db.scalars(select(Note).where(Note.slug == candidate)).first() is not None:
        counter += 1
        candidate = f"{slug[:112]}-{counter}"
    return candidate


def _check_duplicate_note(
    db: Session,
    *,
    certification_id: UUID,
    domain_id: UUID | None,
    topic_id: UUID | None,
    subtopic_id: UUID | None,
    topic_title: str,
) -> Note | None:
    normalized = topic_title.strip().lower()
    stmt = select(Note).where(Note.certification_id == certification_id)
    if domain_id is not None:
        stmt = stmt.where(Note.domain_id == domain_id)
    if topic_id is not None:
        stmt = stmt.where(Note.topic_id == topic_id)
    if subtopic_id is not None:
        stmt = stmt.where(Note.subtopic_id == subtopic_id)
    for note in db.scalars(stmt).all():
        if note.title.strip().lower() == normalized:
            return note
    return None


def _upsert_note_sections_incremental(
    db: Session,
    *,
    note: Note,
    validated_sections: list[GeneratedNoteSectionDraft],
    context_pkg: SourceContextPackage,
) -> list[NoteSection]:
    """Save a batch of validated sections and their NoteSource citations incrementally."""
    existing_by_key = {
        s.section_key: s
        for s in db.scalars(select(NoteSection).where(NoteSection.note_id == note.id)).all()
    }
    saved: list[NoteSection] = []

    for draft in validated_sections:
        order_pos = CANONICAL_ORDER_INDEX.get(draft.section_key, len(existing_by_key) + 1)
        existing = existing_by_key.get(draft.section_key)
        if existing is not None:
            # Remove prior section-level NoteSource rows before replacing
            old_sources = db.scalars(
                select(NoteSource).where(NoteSource.note_section_id == existing.id)
            ).all()
            for src in old_sources:
                db.delete(src)
            existing.heading = draft.heading
            existing.content_markdown = draft.content_markdown
            existing.is_source_supported = draft.is_source_supported
            existing.grounding_type = draft.grounding_type
            existing.source_notes = draft.source_notes
            existing.missing_info_notes = draft.missing_info_notes
            existing.sort_order = order_pos
            section_obj = existing
        else:
            section_obj = NoteSection(
                note_id=note.id,
                section_key=draft.section_key,
                heading=draft.heading,
                content_markdown=draft.content_markdown,
                is_source_supported=draft.is_source_supported,
                grounding_type=draft.grounding_type,
                source_notes=draft.source_notes,
                missing_info_notes=draft.missing_info_notes,
                sort_order=order_pos,
            )
            db.add(section_obj)
            db.flush()
            existing_by_key[draft.section_key] = section_obj

        sync_note_section_sources(
            db,
            note=note,
            section=section_obj,
            cited_refs=draft.cited_chunk_refs,
            context_pkg=context_pkg,
            grounding_type=draft.grounding_type,
        )
        saved.append(section_obj)

    db.commit()
    return saved


def _generate_section_batches(
    db: Session,
    *,
    note: Note,
    cert: Certification,
    domain: ExamDomain | None,
    topic_label: str,
    subtopic_label: str,
    target_section_keys: list[str],
    context_pkg: SourceContextPackage,
    client: OllamaClient,
    missing_info_hint: list[str] | None = None,
) -> int:
    """Sequentially generate requested sections in small batches and persist each batch cleanly."""
    total_saved = 0
    missing_block = (
        "\nKNOWN SOURCE GAPS TO FLAG HONESTLY:\n- " + "\n- ".join(missing_info_hint[:6])
        if missing_info_hint
        else ""
    )

    for offset in range(0, len(target_section_keys), SECTION_BATCH_SIZE):
        batch_keys = target_section_keys[offset : offset + SECTION_BATCH_SIZE]
        section_spec = "\n".join(
            f"- `{k}`: {CANONICAL_SECTION_MAP.get(k, k.replace('_', ' ').title())}"
            for k in batch_keys
        )

        user_prompt = (
            f"Certification: {cert.code} — {cert.title}\n"
            f"Exam Domain: {domain.name if domain else 'General'}\n"
            f"Topic: {topic_label}\n"
            f"Subtopic: {subtopic_label}\n\n"
            f"Write detailed, focused, exam-ready study note content (~150-240 words) for ONLY:\n"
            f"{section_spec}\n"
            f"{missing_block}\n\n"
            f"GROUNDED SOURCE EXCERPTS (cite chunk IDs like C1, C2 in `cited_chunk_refs`):\n"
            f"{context_pkg.prompt_context}\n\n"
            "Start with a clear intuitive explanation before technical details/commands/tables. "
            "Do NOT output empty/N/A filler. Return ONLY valid complete JSON matching the schema."
        )

        batch_payload = client.generate_structured(
            system_prompt=NOTES_SECTION_WRITER_SYSTEM_PROMPT,
            user_prompt=user_prompt,
            response_model=GeneratedSectionBatchPayload,
            temperature=0.25,
            max_tokens=1000,
        )
        validated = validate_and_filter_generated_sections(
            batch_payload.sections,
            has_user_sources=context_pkg.has_user_sources,
        )
        if validated:
            _upsert_note_sections_incremental(
                db,
                note=note,
                validated_sections=validated,
                context_pkg=context_pkg,
            )
            total_saved += len(validated)
            logger.info(
                "Persisted incremental note section batch",
                extra={
                    "extra_fields": {
                        "note_id": str(note.id),
                        "batch_keys": batch_keys,
                        "saved_count": len(validated),
                    }
                },
            )
    return total_saved


def generate_grounded_note(
    db: Session,
    *,
    certification_id: UUID,
    topic_title: str,
    domain_id: UUID | None = None,
    topic_id: UUID | None = None,
    subtopic_id: UUID | None = None,
    resource_ids: list[UUID] | None = None,
    requested_section_keys: list[str] | None = None,
    allow_duplicate: bool = False,
    existing_note_id: UUID | None = None,
    ai_client: OllamaClient | None = None,
) -> Note:
    """Analyze bounded sources and generate grounded multi-section Notes sequentially via Ollama."""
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
    subtopic_label = subtopic.name if subtopic else "All subtopics"

    if existing_note_id is None and not allow_duplicate:
        duplicate = _check_duplicate_note(
            db,
            certification_id=certification_id,
            domain_id=domain_id,
            topic_id=topic_id,
            subtopic_id=subtopic_id,
            topic_title=effective_topic,
        )
        if duplicate is not None:
            raise ConflictError(
                code="DUPLICATE_NOTE",
                message=(
                    f"A note titled '{duplicate.title}' already exists for this certification. "
                    "Use regenerate or pass allow_duplicate=true to create another copy."
                ),
            )

    context_pkg = gather_grounded_source_context(
        db,
        certification_id=certification_id,
        domain_id=domain_id,
        resource_ids=resource_ids,
        topic_query=effective_topic,
    )
    client = ai_client or OllamaClient()

    # Step 1: Analyze source material to choose ONLY supported/relevant sections & summary
    canonical_list = "\n".join(f"- {k}: {h}" for k, h in CANONICAL_NOTE_SECTIONS)
    analysis_prompt = (
        f"Certification: {cert.code} — {cert.title}\n"
        f"Domain: {domain.name if domain else 'General'}\n"
        f"Topic: {effective_topic}\n"
        f"Subtopic: {subtopic_label}\n\n"
        f"AVAILABLE CANONICAL SECTION KEYS (pick only those supported by sources or essential for this topic):\n"
        f"{canonical_list}\n\n"
        f"SOURCE EXCERPTS:\n{context_pkg.prompt_context}\n\n"
        "Analyze the source excerpts and return JSON with title, summary, key_concepts, "
        "supported_section_keys (choose the 4 to 7 strongest source-supported sections rather than empty filler), "
        "and missing_information."
    )
    analysis = client.generate_structured(
        system_prompt=NOTES_ANALYSIS_SYSTEM_PROMPT,
        user_prompt=analysis_prompt,
        response_model=SourceAnalysisPayload,
        temperature=0.2,
        max_tokens=600,
    )

    if requested_section_keys:
        target_keys = [
            normalize_section_key(k)
            for k in requested_section_keys
            if normalize_section_key(k) in CANONICAL_SECTION_MAP
        ]
        target_keys = list(dict.fromkeys(target_keys)) or analysis.supported_section_keys
    else:
        target_keys = analysis.supported_section_keys

    # Create or update the parent Note record BEFORE generating batches so partial progress persists
    if existing_note_id is not None:
        note = db.get(Note, existing_note_id)
        if note is None:
            raise NotFoundError(code="NOTE_NOT_FOUND", message="Study note not found.")
        note.title = analysis.title[:260]
        note.summary = analysis.summary
        note.source_references = context_pkg.source_references
        note.generated_by_model = client.model
        for old_sec in list(note.sections):
            db.delete(old_sec)
        for old_src in list(note.note_sources):
            db.delete(old_src)
        db.commit()
    else:
        note = Note(
            certification_id=certification_id,
            domain_id=domain_id,
            topic_id=topic_id,
            subtopic_id=subtopic_id,
            slug=_unique_slug(db, f"{cert.code}-{analysis.title}"),
            title=analysis.title[:260],
            summary=analysis.summary,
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
        db.commit()

    # Step 2: Sequentially generate and incrementally persist section batches
    _generate_section_batches(
        db,
        note=note,
        cert=cert,
        domain=domain,
        topic_label=effective_topic,
        subtopic_label=subtopic_label,
        target_section_keys=target_keys,
        context_pkg=context_pkg,
        client=client,
        missing_info_hint=analysis.missing_information,
    )

    loaded = db.scalars(
        select(Note)
        .where(Note.id == note.id)
        .options(
            selectinload(Note.sections),
            selectinload(Note.note_sources),
            selectinload(Note.bookmark_record),
            selectinload(Note.revision_record),
        )
        .execution_options(populate_existing=True)
    ).first()
    assert loaded is not None
    return loaded


def regenerate_note_sections(
    db: Session,
    *,
    note_id: UUID,
    section_keys: list[str],
    resource_ids: list[UUID] | None = None,
    ai_client: OllamaClient | None = None,
) -> Note:
    """Regenerate ONLY the selected section(s) of a Note while preserving all other sections."""
    note = db.scalars(
        select(Note).where(Note.id == note_id).options(selectinload(Note.sections))
    ).first()
    if note is None:
        raise NotFoundError(code="NOTE_NOT_FOUND", message="Study note not found.")

    cert = db.get(Certification, note.certification_id)
    if cert is None:
        raise NotFoundError(code="CERTIFICATION_NOT_FOUND", message="Certification not found.")
    domain = db.get(ExamDomain, note.domain_id) if note.domain_id else None
    subtopic = db.get(ExamSubtopic, note.subtopic_id) if note.subtopic_id else None

    normalized_keys = list(
        dict.fromkeys(
            normalize_section_key(k)
            for k in section_keys
            if normalize_section_key(k) in CANONICAL_SECTION_MAP
        )
    )
    if not normalized_keys:
        raise NotFoundError(
            code="INVALID_SECTION_KEYS",
            message="Provide at least one valid canonical section key to regenerate.",
        )

    context_pkg = gather_grounded_source_context(
        db,
        certification_id=note.certification_id,
        domain_id=note.domain_id,
        resource_ids=resource_ids,
        topic_query=f"{note.title} {' '.join(normalized_keys)}",
    )
    client = ai_client or OllamaClient()

    _generate_section_batches(
        db,
        note=note,
        cert=cert,
        domain=domain,
        topic_label=note.title,
        subtopic_label=subtopic.name if subtopic else "All subtopics",
        target_section_keys=normalized_keys,
        context_pkg=context_pkg,
        client=client,
    )

    if context_pkg.source_references:
        note.source_references = context_pkg.source_references
    note.generated_by_model = client.model
    db.commit()

    loaded = db.scalars(
        select(Note)
        .where(Note.id == note.id)
        .options(
            selectinload(Note.sections),
            selectinload(Note.note_sources),
            selectinload(Note.bookmark_record),
            selectinload(Note.revision_record),
        )
        .execution_options(populate_existing=True)
    ).first()
    assert loaded is not None
    return loaded
