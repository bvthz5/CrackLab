"""Source grounding, chunk ranking within context limits, provenance persistence, and MCQ knowledge retrieval."""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.exceptions import NotFoundError
from app.models.certifications import Certification, ExamDomain, ExamSubtopic, ExamTopic
from app.models.resources import Note, NoteSection, NoteSource, Resource, ResourceChunk
from app.notes_engine.text_processor import extract_commands_from_text


@dataclass(slots=True)
class RankedSourceChunk:
    """Chunk + owning resource metadata formatted for context-budgeted AI prompts."""

    chunk_id: UUID
    resource_id: UUID
    chunk_index: int
    resource_title: str
    resource_type: str
    source_locator: str
    source_url: str | None
    source_priority: str
    page_number: int | None
    section_heading: str
    heading_path: str
    content_text: str
    token_estimate: int
    relevance_score: int

    def to_citation_dict(self, *, support_type: str = "directly_supported") -> dict[str, Any]:
        return {
            "resource_id": str(self.resource_id),
            "chunk_id": str(self.chunk_id),
            "source_title": self.resource_title,
            "source_locator": self.source_locator,
            "resource_type": self.resource_type,
            "source_priority": self.source_priority,
            "page_number": self.page_number,
            "section_heading": self.section_heading or self.heading_path,
            "excerpt": self.content_text[:280].strip(),
            "support_type": support_type,
            "external_url": self.source_url,
        }


@dataclass(slots=True)
class SourceContextPackage:
    """Bounded source chunks and reference index ready for local Ollama (num_ctx=4096)."""

    prompt_context: str
    selected_chunks: list[RankedSourceChunk] = field(default_factory=list)
    chunk_lookup: dict[str, RankedSourceChunk] = field(default_factory=dict)
    source_references: list[dict[str, Any]] = field(default_factory=list)
    total_chars: int = 0
    has_user_sources: bool = False


def gather_grounded_source_context(
    db: Session,
    *,
    certification_id: UUID,
    topic_query: str,
    domain_id: UUID | None = None,
    resource_ids: list[UUID] | None = None,
    max_chunks: int = 6,
    max_context_chars: int = 5800,
) -> SourceContextPackage:
    """Rank and gather the most relevant completed source chunks within a 4096-token budget."""
    stmt = (
        select(ResourceChunk, Resource)
        .join(Resource, ResourceChunk.resource_id == Resource.id)
        .options(selectinload(Resource.files), selectinload(Resource.sources))
        .where(Resource.processing_status == "completed")
    )
    if resource_ids:
        stmt = stmt.where(Resource.id.in_(resource_ids))
    else:
        stmt = stmt.where(Resource.certification_id == certification_id)
        if domain_id is not None:
            stmt = stmt.where((Resource.domain_id == domain_id) | (Resource.domain_id.is_(None)))

    rows = list(
        db.execute(stmt.order_by(Resource.created_at.desc(), ResourceChunk.chunk_index)).all()
    )
    if not rows:
        return SourceContextPackage(
            prompt_context=(
                "NO UPLOADED RESOURCES FOUND FOR THIS CERTIFICATION/DOMAIN. "
                "Only provide foundational verified Azure explanations, explicitly classify every "
                "section as `needs_verification` or `additional_explanation` with `is_source_supported: false`, "
                "and clearly identify missing source documentation."
            ),
            has_user_sources=False,
        )

    query_terms = {w.lower() for w in re.findall(r"[A-Za-z0-9]{3,}", topic_query)}
    ranked: list[RankedSourceChunk] = []

    for chunk, res in rows:
        haystack = (
            f"{res.title} {res.topic_label} {chunk.section_heading} "
            f"{chunk.heading_path} {chunk.content_text}"
        ).lower()
        score = sum(1 for term in query_terms if term in haystack)
        if chunk.has_code_or_table:
            score += 1  # Prefer technical chunks containing CLI commands or tables

        original_file = res.files[0].original_filename if res.files else None
        locator = res.source_url or original_file or res.title
        priority = res.sources[0].source_priority if res.sources else "user_provided"

        ranked.append(
            RankedSourceChunk(
                chunk_id=chunk.id,
                resource_id=res.id,
                chunk_index=chunk.chunk_index,
                resource_title=res.title,
                resource_type=res.resource_type,
                source_locator=locator,
                source_url=res.source_url,
                source_priority=priority,
                page_number=chunk.page_number,
                section_heading=chunk.section_heading or chunk.heading_path,
                heading_path=chunk.heading_path,
                content_text=chunk.content_text,
                token_estimate=chunk.token_estimate,
                relevance_score=score,
            )
        )

    if query_terms:
        ranked.sort(key=lambda r: (r.relevance_score, -r.chunk_index), reverse=True)

    selected: list[RankedSourceChunk] = []
    chunk_lookup: dict[str, RankedSourceChunk] = {}
    blocks: list[str] = []
    refs: list[dict[str, Any]] = []
    seen_ref_keys: set[str] = set()
    used_chars = 0

    for item in ranked:
        if len(selected) >= max_chunks:
            break
        page_label = f"Page {item.page_number}" if item.page_number else "N/A"
        short_id = f"C{len(selected) + 1}"
        header = (
            f"[{short_id} | Source: {item.resource_title} | Locator: {item.source_locator} | "
            f"{page_label} | Heading: {item.section_heading} | Priority: {item.source_priority}]"
        )
        block = f"{header}\n{item.content_text}"
        if selected and (used_chars + len(block) > max_context_chars):
            # Include clipped excerpt if we have room for at least 350 chars
            remaining = max_context_chars - used_chars - len(header) - 8
            if remaining < 350:
                break
            block = f"{header}\n{item.content_text[:remaining]}..."

        selected.append(item)
        chunk_lookup[short_id] = item
        chunk_lookup[str(item.chunk_id)] = item
        blocks.append(block)
        used_chars += len(block)

        ref_key = f"{item.resource_id}:{item.page_number}:{item.section_heading}"
        if ref_key not in seen_ref_keys:
            seen_ref_keys.add(ref_key)
            citation = item.to_citation_dict(
                support_type=(
                    "external_official_doc"
                    if item.source_priority
                    in ("microsoft_learn", "official_skills_outline", "azure_docs")
                    else "directly_supported"
                )
            )
            citation["chunk_ref"] = short_id
            refs.append(citation)

    return SourceContextPackage(
        prompt_context="\n\n---\n\n".join(blocks),
        selected_chunks=selected,
        chunk_lookup=chunk_lookup,
        source_references=refs,
        total_chars=used_chars,
        has_user_sources=bool(selected),
    )


def sync_note_section_sources(
    db: Session,
    *,
    note: Note,
    section: NoteSection,
    cited_refs: list[str],
    context_pkg: SourceContextPackage,
    grounding_type: str,
) -> list[dict[str, Any]]:
    """Persist normalized NoteSource rows linking a NoteSection to exact chunks/pages/excerpts."""
    matched_chunks: list[RankedSourceChunk] = []
    seen_ids: set[UUID] = set()

    for ref in cited_refs:
        cleaned = ref.strip().strip("[]")
        item = context_pkg.chunk_lookup.get(cleaned)
        if item and item.chunk_id not in seen_ids:
            seen_ids.add(item.chunk_id)
            matched_chunks.append(item)

    # If the section is directly supported and model omitted explicit C1/C2 IDs, attach top chunks
    if (
        not matched_chunks
        and grounding_type == "directly_supported"
        and context_pkg.selected_chunks
    ):
        matched_chunks = context_pkg.selected_chunks[:2]

    section_citations: list[dict[str, Any]] = []
    for item in matched_chunks:
        support_type = (
            "external_official_doc"
            if item.source_priority in ("microsoft_learn", "official_skills_outline", "azure_docs")
            and grounding_type == "additional_explanation"
            else grounding_type
        )
        db.add(
            NoteSource(
                note_id=note.id,
                note_section_id=section.id,
                resource_id=item.resource_id,
                chunk_id=item.chunk_id,
                source_title=item.resource_title,
                source_locator=item.source_locator,
                page_number=item.page_number,
                section_heading=item.section_heading[:260],
                excerpt=item.content_text[:400].strip(),
                support_type=support_type,
                external_url=item.source_url,
            )
        )
        section_citations.append(item.to_citation_dict(support_type=support_type))

    section.source_references = section_citations
    return section_citations


def get_knowledge_bundle(
    db: Session,
    *,
    certification_id: UUID,
    domain_id: UUID | None = None,
    topic_id: UUID | None = None,
    subtopic_id: UUID | None = None,
    max_chunks: int = 20,
) -> dict[str, Any]:
    """Reusable structured knowledge bundle preparing future Phase 4 MCQ Engine integration.

    Returns certification, domain, topic, subtopic, grounded chunks, structured notes,
    extracted technical commands, important differences, and exam-focused concepts.
    """
    cert = db.get(Certification, certification_id)
    if cert is None:
        raise NotFoundError(code="CERTIFICATION_NOT_FOUND", message="Certification not found.")

    domain = db.get(ExamDomain, domain_id) if domain_id else None
    topic = db.get(ExamTopic, topic_id) if topic_id else None
    subtopic = db.get(ExamSubtopic, subtopic_id) if subtopic_id else None

    note_stmt = (
        select(Note)
        .options(selectinload(Note.sections), selectinload(Note.note_sources))
        .where(Note.certification_id == certification_id)
        .order_by(Note.updated_at.desc())
    )
    if domain_id is not None:
        note_stmt = note_stmt.where(Note.domain_id == domain_id)
    if topic_id is not None:
        note_stmt = note_stmt.where(Note.topic_id == topic_id)
    if subtopic_id is not None:
        note_stmt = note_stmt.where(Note.subtopic_id == subtopic_id)

    notes = list(db.scalars(note_stmt).all())

    chunk_stmt = (
        select(ResourceChunk, Resource)
        .join(Resource, ResourceChunk.resource_id == Resource.id)
        .where(
            Resource.certification_id == certification_id,
            Resource.processing_status == "completed",
        )
        .order_by(Resource.created_at.desc(), ResourceChunk.chunk_index)
        .limit(max_chunks)
    )
    if domain_id is not None:
        chunk_stmt = chunk_stmt.where(
            (Resource.domain_id == domain_id) | (Resource.domain_id.is_(None))
        )
    chunk_rows = list(db.execute(chunk_stmt).all())

    technical_commands: list[str] = []
    seen_cmds: set[str] = set()
    important_differences: list[dict[str, str]] = []
    exam_concepts: list[dict[str, str]] = []

    def add_commands(text: str) -> None:
        for cmd in extract_commands_from_text(text):
            if cmd not in seen_cmds:
                seen_cmds.add(cmd)
                technical_commands.append(cmd)

    serialized_notes: list[dict[str, Any]] = []
    for n in notes:
        serialized_notes.append(
            {
                "id": str(n.id),
                "title": n.title,
                "summary": n.summary,
                "revision_status": n.revision_status,
                "sections": [
                    {
                        "section_key": s.section_key,
                        "heading": s.heading,
                        "grounding_type": s.grounding_type,
                        "is_source_supported": s.is_source_supported,
                        "content_markdown": s.content_markdown,
                    }
                    for s in n.sections
                ],
            }
        )
        for sec in n.sections:
            add_commands(sec.content_markdown)
            if sec.section_key in (
                "differences_from_related_services",
                "important_differences",
                "advantages_and_limitations",
            ):
                important_differences.append(
                    {
                        "note_title": n.title,
                        "heading": sec.heading,
                        "content_markdown": sec.content_markdown,
                    }
                )
            if sec.section_key in (
                "exam_key_points",
                "common_mistakes",
                "troubleshooting",
                "security_considerations",
                "quick_revision_summary",
            ):
                exam_concepts.append(
                    {
                        "note_title": n.title,
                        "section_key": sec.section_key,
                        "heading": sec.heading,
                        "content_markdown": sec.content_markdown,
                    }
                )

    serialized_chunks: list[dict[str, Any]] = []
    for chunk, res in chunk_rows:
        add_commands(chunk.content_text)
        serialized_chunks.append(
            {
                "chunk_id": str(chunk.id),
                "resource_id": str(res.id),
                "resource_title": res.title,
                "resource_type": res.resource_type,
                "source_url": res.source_url,
                "page_number": chunk.page_number,
                "section_heading": chunk.section_heading or chunk.heading_path,
                "chunk_index": chunk.chunk_index,
                "content_text": chunk.content_text,
                "chunk_checksum": chunk.chunk_checksum,
            }
        )

    return {
        "certification": {"id": str(cert.id), "code": cert.code, "title": cert.title},
        "domain": {"id": str(domain.id), "code": domain.code, "name": domain.name}
        if domain
        else None,
        "topic": {"id": str(topic.id), "slug": topic.slug, "name": topic.name} if topic else None,
        "subtopic": {"id": str(subtopic.id), "slug": subtopic.slug, "name": subtopic.name}
        if subtopic
        else None,
        "source_chunks": serialized_chunks,
        "notes": serialized_notes,
        "technical_commands": technical_commands,
        "important_differences": important_differences,
        "exam_focused_concepts": exam_concepts,
    }
