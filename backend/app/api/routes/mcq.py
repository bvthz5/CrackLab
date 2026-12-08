"""MCQ Lab routes: templates, AI generation, QC-validated question bank, and timed exam runner."""

from __future__ import annotations

from decimal import Decimal
from uuid import UUID

from fastapi import APIRouter, Body, Depends, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.config import get_settings
from app.core.exceptions import AppError, ConflictError, NotFoundError
from app.db.session import get_db
from app.exam_engine.deduplicator import (
    build_token_fingerprint,
    compute_content_hash,
    find_duplicate_question,
    get_exposed_question_ids,
    normalize_question_text,
)
from app.exam_engine.exam_runner import (
    build_active_exam_view,
    get_exam_review_payload,
    save_exam_answer,
    start_regular_exam,
    submit_exam_session,
)
from app.exam_engine.mcq_generator import (
    analyze_template_resource,
    generate_mcq_batch,
    reanalyze_template_resource,
)
from app.exam_engine.quality_control import validate_mcq_candidate
from app.models.certifications import Certification
from app.models.exam import ExamSession, ExamTemplate
from app.models.mcq import Question, QuestionOption, QuestionSource, QuestionTag
from app.schemas.api import (
    ExamTemplateRead,
    MCQGenerateRequest,
    MCQQuestionCreateRequest,
    SaveAnswerRequest,
    StartExamRequest,
    SubmitExamRequest,
    TemplateAnalyzeRequest,
)

router = APIRouter(prefix="/mcq", tags=["MCQ Lab"])


@router.get("/templates", response_model=list[ExamTemplateRead])
def list_templates(
    certification_id: UUID | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[ExamTemplate]:
    stmt = select(ExamTemplate).order_by(ExamTemplate.created_at.desc())
    if certification_id is not None:
        stmt = stmt.where(ExamTemplate.certification_id == certification_id)
    return list(db.scalars(stmt).all())


@router.post(
    "/templates/analyze", response_model=ExamTemplateRead, status_code=status.HTTP_201_CREATED
)
def analyze_template(
    payload: TemplateAnalyzeRequest,
    db: Session = Depends(get_db),
) -> ExamTemplate:
    return analyze_template_resource(
        db,
        certification_id=payload.certification_id,
        resource_id=payload.resource_id,
        name=payload.name,
        duration_minutes=payload.duration_minutes,
        default_question_count=payload.default_question_count,
    )


@router.post("/templates/{template_id}/reanalyze", response_model=ExamTemplateRead)
def reanalyze_template(
    template_id: UUID,
    db: Session = Depends(get_db),
) -> ExamTemplate:
    """Re-analyze an uploaded exam template using its original preserved resource."""
    return reanalyze_template_resource(db, template_id=template_id)


@router.get("/questions/stats")
def question_bank_stats(
    certification_id: UUID = Query(...),
    db: Session = Depends(get_db),
) -> dict[str, object]:
    approved_rows = list(
        db.scalars(
            select(Question).where(
                Question.certification_id == certification_id,
                Question.validation_status == "approved",
            )
        ).all()
    )
    all_approved = [q.id for q in approved_rows]
    exposed = get_exposed_question_ids(db, certification_id)
    unexposed = [qid for qid in all_approved if qid not in exposed]

    difficulty_distribution: dict[str, int] = {
        "foundation": 0,
        "intermediate": 0,
        "advanced": 0,
        "expert": 0,
        "brutal": 0,
    }
    domain_counts: dict[str, int] = {}
    topic_counts: dict[str, int] = {}
    for q in approved_rows:
        difficulty_distribution[q.difficulty] = difficulty_distribution.get(q.difficulty, 0) + 1
        if q.domain_id:
            dkey = str(q.domain_id)
            domain_counts[dkey] = domain_counts.get(dkey, 0) + 1
        if q.topic_id:
            tkey = str(q.topic_id)
            topic_counts[tkey] = topic_counts.get(tkey, 0) + 1

    return {
        "total_approved": len(all_approved),
        "previously_exposed": len(all_approved) - len(unexposed),
        "fresh_unexposed": len(unexposed),
        "difficulty_distribution": difficulty_distribution,
        "domain_counts": domain_counts,
        "topic_counts": topic_counts,
    }


@router.post("/questions", status_code=status.HTTP_201_CREATED)
def create_mcq_question(
    payload: MCQQuestionCreateRequest,
    db: Session = Depends(get_db),
) -> dict[str, object]:
    """Author a validated MCQ with QC checks and duplicate detection."""
    if db.get(Certification, payload.certification_id) is None:
        raise NotFoundError(code="CERTIFICATION_NOT_FOUND", message="Certification not found.")

    is_valid, qc_errors = validate_mcq_candidate(payload.model_dump())
    if not is_valid:
        raise AppError(
            code="QUESTION_QC_FAILED",
            message="Question failed quality control validation.",
            details=[{"issue": err} for err in qc_errors],
        )

    settings = get_settings()
    is_dup, dup_reason, sim = find_duplicate_question(
        db,
        certification_id=payload.certification_id,
        scenario_text=payload.scenario_text,
        question_text=payload.question_text,
        similarity_threshold=settings.similarity_duplicate_threshold,
    )
    if is_dup:
        raise ConflictError(
            code="DUPLICATE_QUESTION",
            message=f"Duplicate question rejected ({dup_reason}, similarity={sim:.2f}).",
        )

    normalized = normalize_question_text(payload.scenario_text, payload.question_text)
    q = Question(
        certification_id=payload.certification_id,
        domain_id=payload.domain_id,
        topic_id=payload.topic_id,
        question_type=payload.question_type,
        difficulty=payload.difficulty,
        validation_status="approved",
        scenario_text=payload.scenario_text,
        question_text=payload.question_text,
        normalized_text=normalized,
        content_hash=compute_content_hash(normalized),
        token_fingerprint=build_token_fingerprint(normalized),
        explanation=payload.explanation,
        required_selections=sum(1 for o in payload.options if o.is_correct),
        max_marks=Decimal("2.00")
        if payload.question_type == "multiple_choice"
        else Decimal("1.00"),
    )
    for idx, opt in enumerate(payload.options, start=1):
        q.options.append(
            QuestionOption(
                option_key=opt.option_key.strip().upper(),
                option_text=opt.option_text.strip(),
                is_correct=opt.is_correct,
                distractor_explanation=opt.distractor_explanation.strip(),
                sort_order=idx,
            )
        )
    for tag in sorted({t.strip().lower() for t in payload.tags if t.strip()}):
        q.tags.append(QuestionTag(tag=tag))
    q.sources.append(
        QuestionSource(
            source_title=payload.source_title,
            source_url_or_path=payload.source_url_or_path,
            is_inferred=False,
        )
    )
    db.add(q)
    db.commit()
    db.refresh(q)
    return {"id": str(q.id), "validation_status": q.validation_status, "difficulty": q.difficulty}


@router.post("/generate", status_code=status.HTTP_201_CREATED)
def generate_mcqs(
    payload: MCQGenerateRequest,
    db: Session = Depends(get_db),
) -> dict[str, object]:
    """Generate fresh, QC-validated, non-duplicate BRUTAL/EXPERT MCQs using local Ollama."""
    batch, questions = generate_mcq_batch(
        db,
        certification_id=payload.certification_id,
        count=payload.count,
        difficulty=payload.difficulty,
        domain_id=payload.domain_id,
        topic_id=payload.topic_id,
        template_id=payload.template_id,
    )
    return {
        "batch_id": str(batch.id),
        "model": batch.model_name,
        "status": batch.status,
        "requested_count": batch.requested_count,
        "approved_count": batch.approved_count,
        "rejected_count": batch.rejected_count,
        "duplicate_rejected_count": batch.duplicate_rejected_count,
        "qc_summary": batch.qc_summary,
        "approved_question_ids": [str(q.id) for q in questions],
    }


@router.post("/exams/start", status_code=status.HTTP_201_CREATED)
def start_exam(
    payload: StartExamRequest,
    db: Session = Depends(get_db),
) -> dict[str, object]:
    """Start a timed MCQ exam returning answer-key-stripped questions only."""
    session_obj = start_regular_exam(
        db,
        certification_id=payload.certification_id,
        question_count=payload.question_count,
        duration_minutes=payload.duration_minutes,
        difficulty=payload.difficulty,
        domain_id=payload.domain_id,
        topic_id=payload.topic_id,
        template_id=payload.template_id,
        exam_mode=payload.exam_mode,
        exclude_previously_exposed=payload.exclude_previously_exposed,
        auto_generate_if_insufficient=payload.auto_generate_if_insufficient,
    )
    return build_active_exam_view(db, session_obj.id)


@router.get("/exams")
def list_exam_sessions(
    certification_id: UUID | None = Query(default=None),
    session_type: str | None = Query(default=None),
    session_status: str | None = Query(default=None, alias="status"),
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
) -> list[dict[str, object]]:
    stmt = (
        select(ExamSession)
        .options(
            selectinload(ExamSession.result),
            selectinload(ExamSession.certification),
            selectinload(ExamSession.session_questions),
        )
        .order_by(ExamSession.started_at.desc())
        .limit(limit)
    )
    if certification_id is not None:
        stmt = stmt.where(ExamSession.certification_id == certification_id)
    if session_type is not None:
        stmt = stmt.where(ExamSession.session_type == session_type)
    if session_status is not None:
        stmt = stmt.where(ExamSession.status == session_status)
    sessions = list(db.scalars(stmt).all())
    return [
        {
            "session_id": str(s.id),
            "certification_id": str(s.certification_id),
            "certification_code": s.certification.code if s.certification else "",
            "title": s.title,
            "session_type": s.session_type,
            "status": s.status,
            "duration_seconds": s.duration_seconds,
            "started_at": s.started_at.isoformat(),
            "submitted_at": s.submitted_at.isoformat() if s.submitted_at else None,
            "percentage_score": str(s.result.percentage_score) if s.result else None,
            "raw_score": str(s.result.raw_score) if s.result else None,
            "max_score": str(s.result.max_score) if s.result else None,
            "correct_count": s.result.correct_count if s.result else 0,
            "incorrect_count": s.result.incorrect_count if s.result else 0,
            "answered_count": s.result.answered_count if s.result else 0,
            "total_questions": s.result.total_questions
            if s.result
            else len(s.session_questions),
        }
        for s in sessions
    ]


@router.get("/exams/{session_id}")
def get_active_exam(session_id: UUID, db: Session = Depends(get_db)) -> dict[str, object]:
    """Fetch active exam state (strictly NO correct answers, explanations, or hints)."""
    return build_active_exam_view(db, session_id)


@router.put("/exams/{session_id}/answers")
def save_answer(
    session_id: UUID,
    payload: SaveAnswerRequest,
    db: Session = Depends(get_db),
) -> dict[str, object]:
    ans = save_exam_answer(
        db,
        session_id=session_id,
        session_question_id=payload.session_question_id,
        selected_option_keys=payload.selected_option_keys,
        is_flagged=payload.is_flagged,
        time_spent_seconds=payload.time_spent_seconds,
    )
    return {
        "session_question_id": str(ans.session_question_id),
        "selected_option_keys": ans.selected_option_keys,
        "is_answered": ans.is_answered,
        "is_flagged": ans.is_flagged,
    }


@router.post("/exams/{session_id}/submit")
def submit_exam(
    session_id: UUID,
    payload: SubmitExamRequest | None = Body(default=None),
    db: Session = Depends(get_db),
) -> dict[str, object]:
    return submit_exam_session(
        db,
        session_id=session_id,
        timed_out=payload.timed_out if payload else False,
    )


@router.get("/exams/{session_id}/results")
def get_exam_results(session_id: UUID, db: Session = Depends(get_db)) -> dict[str, object]:
    return get_exam_review_payload(db, session_id)
