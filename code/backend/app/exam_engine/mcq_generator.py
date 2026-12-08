"""Exam template analyzer and AI MCQ generation pipeline with QC and duplicate rejection."""

from __future__ import annotations

from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ai.ollama_client import OllamaClient
from app.ai.prompts import MCQ_SYSTEM_PROMPT, TEMPLATE_ANALYSIS_SYSTEM_PROMPT
from app.core.config import get_settings
from app.core.exceptions import NotFoundError
from app.exam_engine.deduplicator import (
    build_token_fingerprint,
    compute_content_hash,
    find_duplicate_question,
    normalize_question_text,
)
from app.exam_engine.quality_control import validate_mcq_candidate
from app.models.certifications import Certification, ExamDomain, ExamTopic
from app.models.exam import ExamTemplate
from app.models.mcq import (
    Question,
    QuestionGenerationBatch,
    QuestionOption,
    QuestionSource,
    QuestionTag,
)
from app.models.resources import Note, NoteSection, Resource, ResourceChunk


class TemplateAnalysisResult(BaseModel):
    question_style: str
    default_difficulty: str = "brutal"
    options_per_question: int = Field(default=4, ge=3, le=6)
    single_vs_multi_ratio: str = "75% single_choice, 25% multiple_choice"
    scenario_length: str = "multi-paragraph enterprise scenario"
    technical_depth: str = "expert/brutal"
    distractor_patterns: list[str] = Field(default_factory=list)
    allowed_formats: list[str] = Field(
        default_factory=lambda: ["single_choice", "multiple_choice", "scenario"]
    )
    domain_distribution_notes: str = ""
    skills_assessed: list[str] = Field(default_factory=list)


class GeneratedOption(BaseModel):
    option_key: str
    option_text: str
    is_correct: bool
    distractor_explanation: str


class GeneratedQuestionItem(BaseModel):
    question_type: str = "single_choice"
    difficulty: str = "brutal"
    scenario_text: str | None = None
    question_text: str
    required_selections: int = 1
    explanation: str
    options: list[GeneratedOption]
    tags: list[str] = Field(default_factory=list)
    source_title: str = ""
    source_quote: str = ""
    is_inferred: bool = False


class GeneratedMCQBatchPayload(BaseModel):
    questions: list[GeneratedQuestionItem] = Field(min_length=1)


def analyze_template_resource(
    db: Session,
    *,
    certification_id: UUID,
    resource_id: UUID,
    name: str,
    duration_minutes: int = 60,
    default_question_count: int = 20,
    ai_client: OllamaClient | None = None,
) -> ExamTemplate:
    """Use local Ollama to extract structural format metadata from an uploaded exam template."""
    cert = db.get(Certification, certification_id)
    if cert is None:
        raise NotFoundError(code="CERTIFICATION_NOT_FOUND", message="Certification not found.")
    resource = db.get(Resource, resource_id)
    if resource is None:
        raise NotFoundError(code="RESOURCE_NOT_FOUND", message="Template resource not found.")

    client = ai_client or OllamaClient()
    excerpt = resource.raw_text[:8000]
    prompt = f"""Analyze this exam template structure for {cert.code} ({cert.title}).
Extract ONLY format, style, scenario depth, option count, distractor patterns, and skills assessed.
Do NOT copy or reproduce any exam questions.

TEMPLATE DOCUMENT:
{excerpt}"""

    analysis = client.generate_structured(
        system_prompt=TEMPLATE_ANALYSIS_SYSTEM_PROMPT,
        user_prompt=prompt,
        response_model=TemplateAnalysisResult,
    )

    valid_formats = [
        f
        for f in analysis.allowed_formats
        if f
        in {
            "single_choice",
            "multiple_choice",
            "scenario",
            "case_study",
            "matching",
            "ordering",
            "build_list",
        }
    ] or ["single_choice", "multiple_choice", "scenario"]

    template = ExamTemplate(
        certification_id=certification_id,
        name=name,
        description=analysis.question_style,
        source_resource_id=resource_id,
        default_question_count=default_question_count,
        duration_minutes=duration_minutes,
        default_difficulty=(
            analysis.default_difficulty
            if analysis.default_difficulty
            in {"foundation", "intermediate", "advanced", "expert", "brutal"}
            else "brutal"
        ),
        allowed_formats=valid_formats,
        analysis_profile=analysis.model_dump(),
    )
    db.add(template)
    db.commit()
    db.refresh(template)
    return template


def reanalyze_template_resource(
    db: Session,
    *,
    template_id: UUID,
    ai_client: OllamaClient | None = None,
) -> ExamTemplate:
    """Re-analyze a saved exam template from its linked source resource without losing history."""
    template = db.get(ExamTemplate, template_id)
    if template is None:
        raise NotFoundError(code="TEMPLATE_NOT_FOUND", message="Exam template not found.")
    if template.source_resource_id is None:
        raise NotFoundError(
            code="TEMPLATE_RESOURCE_MISSING",
            message="This seeded default template has no uploaded source document to reanalyze. Upload a template resource first.",
        )
    resource = db.get(Resource, template.source_resource_id)
    if resource is None:
        raise NotFoundError(
            code="RESOURCE_NOT_FOUND",
            message="The original template source resource could not be found.",
        )
    cert = db.get(Certification, template.certification_id)
    if cert is None:
        raise NotFoundError(code="CERTIFICATION_NOT_FOUND", message="Certification not found.")

    client = ai_client or OllamaClient()
    excerpt = resource.raw_text[:8000]
    prompt = f"""Re-analyze this exam template structure for {cert.code} ({cert.title}).
Extract ONLY format, style, scenario depth, option count, distractor patterns, and skills assessed.
Do NOT copy or reproduce any exam questions.

TEMPLATE DOCUMENT:
{excerpt}"""

    analysis = client.generate_structured(
        system_prompt=TEMPLATE_ANALYSIS_SYSTEM_PROMPT,
        user_prompt=prompt,
        response_model=TemplateAnalysisResult,
    )

    valid_formats = [
        f
        for f in analysis.allowed_formats
        if f
        in {
            "single_choice",
            "multiple_choice",
            "scenario",
            "case_study",
            "matching",
            "ordering",
            "build_list",
        }
    ] or ["single_choice", "multiple_choice", "scenario"]

    template.description = analysis.question_style
    template.default_difficulty = (
        analysis.default_difficulty
        if analysis.default_difficulty
        in {"foundation", "intermediate", "advanced", "expert", "brutal"}
        else template.default_difficulty
    )
    template.allowed_formats = valid_formats
    template.analysis_profile = analysis.model_dump()
    db.commit()
    db.refresh(template)
    return template


def generate_mcq_batch(
    db: Session,
    *,
    certification_id: UUID,
    count: int = 5,
    difficulty: str = "brutal",
    domain_id: UUID | None = None,
    topic_id: UUID | None = None,
    template_id: UUID | None = None,
    avoid_question_texts: list[str] | None = None,
    focus_concepts: list[str] | None = None,
    ai_client: OllamaClient | None = None,
) -> tuple[QuestionGenerationBatch, list[Question]]:
    """Run the 14-step AI MCQ generation, QC validation, and deduplication pipeline."""
    cert = db.get(Certification, certification_id)
    if cert is None:
        raise NotFoundError(code="CERTIFICATION_NOT_FOUND", message="Certification not found.")

    domain = db.get(ExamDomain, domain_id) if domain_id else None
    topic = db.get(ExamTopic, topic_id) if topic_id else None
    template = db.get(ExamTemplate, template_id) if template_id else None
    if template is None:
        template = db.scalars(
            select(ExamTemplate).where(ExamTemplate.certification_id == certification_id)
        ).first()

    client = ai_client or OllamaClient()
    settings = get_settings()

    batch = QuestionGenerationBatch(
        certification_id=certification_id,
        domain_id=domain_id,
        template_id=template.id if template else None,
        model_name=client.model,
        requested_count=count,
        status="running",
    )
    db.add(batch)
    db.flush()

    # Gather supporting resource chunks and notes
    chunk_stmt = (
        select(ResourceChunk, Resource)
        .join(Resource, ResourceChunk.resource_id == Resource.id)
        .where(
            Resource.certification_id == certification_id,
            Resource.processing_status == "completed",
        )
    )
    if domain_id is not None:
        chunk_stmt = chunk_stmt.where(
            (Resource.domain_id == domain_id) | (Resource.domain_id.is_(None))
        )
    chunk_rows = list(db.execute(chunk_stmt.limit(8)).all())

    note_stmt = select(Note).where(Note.certification_id == certification_id)
    if topic_id is not None:
        note_stmt = note_stmt.where(Note.topic_id == topic_id)
    notes = list(db.scalars(note_stmt.limit(4)).all())

    context_blocks: list[str] = []
    source_lookup: dict[str, tuple[Resource, ResourceChunk | None]] = {}
    for chunk, res in chunk_rows:
        source_lookup[res.title.lower()] = (res, chunk)
        context_blocks.append(
            f"[RESOURCE: {res.title} | Heading: {chunk.heading_path}]\n{chunk.content_text}"
        )
    for note in notes:
        secs = list(
            db.scalars(
                select(NoteSection)
                .where(NoteSection.note_id == note.id)
                .order_by(NoteSection.sort_order)
                .limit(5)
            ).all()
        )
        sec_text = "\n".join(f"### {s.heading}\n{s.content_markdown[:500]}" for s in secs)
        context_blocks.append(f"[STUDY NOTE: {note.title}]\n{sec_text}")

    # Collect existing recent question stems to instruct model to avoid repetition
    recent_questions = list(
        db.scalars(
            select(Question)
            .where(Question.certification_id == certification_id)
            .order_by(Question.created_at.desc())
            .limit(12)
        ).all()
    )
    avoid_list = list(avoid_question_texts or []) + [
        q.question_text[:180] for q in recent_questions
    ]
    allowed_formats = (
        list(template.allowed_formats)
        if template and template.allowed_formats
        else ["single_choice", "multiple_choice", "scenario"]
    )

    user_prompt = f"""Generate {count} original, challenging Azure certification questions.
Certification: {cert.code} — {cert.title}
Domain: {domain.name if domain else "Any official domain for this certification"}
Topic: {topic.name if topic else "Key exam skills"}
Target Difficulty: {difficulty.upper()}
Allowed Formats: {", ".join(allowed_formats)}
Template Profile: {template.analysis_profile if template else {}}
Focus Concepts (if revision): {", ".join(focus_concepts) if focus_concepts else "Broad syllabus coverage"}

AVOID REPEATING OR PARAPHRASING THESE PREVIOUS QUESTIONS:
{chr(10).join(f"- {txt}" for txt in avoid_list[:15]) or "- None yet"}

SUPPORTING LEARNING MATERIALS:
{chr(10).join(context_blocks) or "No uploaded files yet — adhere strictly to official Microsoft Learn documentation for this certification and mark is_inferred=true where not backed by an uploaded file."}"""

    try:
        generated = client.generate_structured(
            system_prompt=MCQ_SYSTEM_PROMPT,
            user_prompt=user_prompt,
            response_model=GeneratedMCQBatchPayload,
        )
    except Exception as exc:
        batch.status = "failed"
        batch.qc_summary = {"error": str(exc)}
        db.commit()
        raise

    approved_questions: list[Question] = []
    batch_fingerprints: list[tuple[str, str, dict[str, float]]] = []
    rejection_reasons: list[dict[str, object]] = []

    for idx, item in enumerate(generated.questions, start=1):
        cand_dict = item.model_dump()
        is_valid, qc_errors = validate_mcq_candidate(cand_dict, allowed_formats=allowed_formats)
        if not is_valid:
            batch.rejected_count += 1
            rejection_reasons.append({"candidate_index": idx, "qc_errors": qc_errors})
            continue

        is_dup, dup_reason, sim = find_duplicate_question(
            db,
            certification_id=certification_id,
            scenario_text=item.scenario_text,
            question_text=item.question_text,
            similarity_threshold=settings.similarity_duplicate_threshold,
            extra_fingerprints=batch_fingerprints,
        )
        if is_dup:
            batch.duplicate_rejected_count += 1
            rejection_reasons.append(
                {
                    "candidate_index": idx,
                    "duplicate_reason": dup_reason,
                    "similarity": round(sim, 3),
                }
            )
            continue

        normalized = normalize_question_text(item.scenario_text, item.question_text)
        content_hash = compute_content_hash(normalized)
        fingerprint = build_token_fingerprint(normalized)
        batch_fingerprints.append((f"candidate-{idx}", content_hash, fingerprint))

        q_obj = Question(
            certification_id=certification_id,
            domain_id=domain_id,
            topic_id=topic_id,
            generation_batch_id=batch.id,
            question_type=item.question_type,
            difficulty=item.difficulty,
            validation_status="approved",
            scenario_text=item.scenario_text,
            question_text=item.question_text,
            normalized_text=normalized,
            content_hash=content_hash,
            token_fingerprint=fingerprint,
            explanation=item.explanation,
            required_selections=sum(1 for o in item.options if o.is_correct),
            max_marks=Decimal("2.00")
            if item.question_type == "multiple_choice"
            else Decimal("1.00"),
        )
        for opt_idx, opt in enumerate(item.options, start=1):
            q_obj.options.append(
                QuestionOption(
                    option_key=opt.option_key.strip().upper()[:8],
                    option_text=opt.option_text.strip(),
                    is_correct=opt.is_correct,
                    distractor_explanation=opt.distractor_explanation.strip(),
                    sort_order=opt_idx,
                )
            )
        for tag in sorted({t.strip().lower()[:64] for t in item.tags if t.strip()}):
            q_obj.tags.append(QuestionTag(tag=tag))

        # Attach supporting source link
        matched_source = source_lookup.get(item.source_title.lower().strip())
        if matched_source is None and chunk_rows:
            matched_source = (chunk_rows[0][1], chunk_rows[0][0])

        q_obj.sources.append(
            QuestionSource(
                resource_id=matched_source[0].id if matched_source else None,
                chunk_id=matched_source[1].id if (matched_source and matched_source[1]) else None,
                source_title=(
                    item.source_title
                    or (
                        matched_source[0].title
                        if matched_source
                        else f"{cert.code} Official Skills"
                    )
                ),
                source_url_or_path=(
                    (matched_source[0].source_url or matched_source[0].title)
                    if matched_source
                    else cert.official_study_guide_url
                ),
                source_quote=item.source_quote,
                is_inferred=item.is_inferred or (matched_source is None),
            )
        )

        db.add(q_obj)
        db.flush()
        approved_questions.append(q_obj)
        batch.approved_count += 1

    batch.status = (
        "completed"
        if batch.approved_count >= count
        else ("partial" if batch.approved_count > 0 else "failed")
    )
    batch.qc_summary = {"rejections": rejection_reasons}
    db.commit()
    db.refresh(batch)
    return batch, approved_questions
