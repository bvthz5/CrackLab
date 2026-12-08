"""Written Exam Lab routes: short answers, exact commands, troubleshooting, and evaluation."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.exceptions import NotFoundError
from app.db.session import get_db
from app.exam_engine.written_evaluator import (
    generate_written_questions,
    submit_and_evaluate_written_answer,
)
from app.models.certifications import Certification
from app.models.written import WrittenAnswerRubric, WrittenQuestion, WrittenSubmission
from app.schemas.api import (
    WrittenGenerateRequest,
    WrittenQuestionCreateRequest,
    WrittenSubmitRequest,
)

router = APIRouter(prefix="/written-exam", tags=["Written Exam Lab"])


@router.get("/questions")
def list_written_questions(
    certification_id: UUID | None = Query(default=None),
    answer_format: str | None = Query(default=None),
    difficulty: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[dict[str, object]]:
    """List written exam prompts (expected_answer hidden prior to submission)."""
    stmt = (
        select(WrittenQuestion)
        .options(selectinload(WrittenQuestion.rubric))
        .order_by(WrittenQuestion.created_at.desc())
    )
    if certification_id is not None:
        stmt = stmt.where(WrittenQuestion.certification_id == certification_id)
    if answer_format is not None:
        stmt = stmt.where(WrittenQuestion.answer_format == answer_format)
    if difficulty is not None:
        stmt = stmt.where(WrittenQuestion.difficulty == difficulty)

    rows = list(db.scalars(stmt).all())
    return [
        {
            "id": str(q.id),
            "certification_id": str(q.certification_id),
            "domain_id": str(q.domain_id) if q.domain_id else None,
            "topic_id": str(q.topic_id) if q.topic_id else None,
            "answer_format": q.answer_format,
            "grading_mode": q.grading_mode,
            "difficulty": q.difficulty,
            "prompt_text": q.prompt_text,
            "exact_syntax_required": q.exact_syntax_required,
            "max_marks": str(q.max_marks),
            "required_concepts_count": len(q.rubric.required_concepts) if q.rubric else 0,
        }
        for q in rows
    ]


@router.post("/questions", status_code=status.HTTP_201_CREATED)
def create_written_question(
    payload: WrittenQuestionCreateRequest,
    db: Session = Depends(get_db),
) -> dict[str, object]:
    if db.get(Certification, payload.certification_id) is None:
        raise NotFoundError(code="CERTIFICATION_NOT_FOUND", message="Certification not found.")

    q = WrittenQuestion(
        certification_id=payload.certification_id,
        domain_id=payload.domain_id,
        topic_id=payload.topic_id,
        answer_format=payload.answer_format,
        grading_mode=payload.grading_mode,
        difficulty=payload.difficulty,
        prompt_text=payload.prompt_text,
        expected_answer=payload.expected_answer,
        accepted_alternatives=payload.accepted_alternatives,
        command_aliases=payload.command_aliases,
        exact_syntax_required=payload.exact_syntax_required,
        explanation=payload.explanation,
        max_marks=payload.max_marks,
    )
    q.rubric = WrittenAnswerRubric(
        required_concepts=payload.required_concepts,
        scoring_notes=payload.scoring_notes,
        criteria=[
            {"dimension": "technical_correctness", "max_marks": float(payload.max_marks) * 0.5},
            {"dimension": "completeness", "max_marks": float(payload.max_marks) * 0.5},
        ],
    )
    db.add(q)
    db.commit()
    db.refresh(q)
    return {"id": str(q.id), "answer_format": q.answer_format, "grading_mode": q.grading_mode}


@router.post("/generate", status_code=status.HTTP_201_CREATED)
def generate_written(
    payload: WrittenGenerateRequest,
    db: Session = Depends(get_db),
) -> dict[str, object]:
    created = generate_written_questions(
        db,
        certification_id=payload.certification_id,
        count=payload.count,
        difficulty=payload.difficulty,
        domain_id=payload.domain_id,
        topic_id=payload.topic_id,
        answer_formats=payload.answer_formats or None,
    )
    return {
        "generated_count": len(created),
        "question_ids": [str(q.id) for q in created],
    }


@router.post("/submit", status_code=status.HTTP_201_CREATED)
def submit_written_answer(
    payload: WrittenSubmitRequest,
    db: Session = Depends(get_db),
) -> dict[str, object]:
    """Submit a written response and receive deterministic or AI-rubric evaluation."""
    sub, ev = submit_and_evaluate_written_answer(
        db,
        written_question_id=payload.written_question_id,
        user_answer=payload.user_answer,
    )
    q = sub.written_question
    return {
        "submission_id": str(sub.id),
        "written_question_id": str(q.id),
        "prompt_text": q.prompt_text,
        "user_answer": sub.user_answer,
        "expected_answer": q.expected_answer,
        "accepted_alternatives": q.accepted_alternatives,
        "command_aliases": q.command_aliases,
        "evaluation_method": ev.evaluation_method,
        "is_correct": ev.is_correct,
        "marks_awarded": str(ev.marks_awarded),
        "max_marks": str(ev.max_marks),
        "percentage_score": str(ev.percentage_score),
        "matched_rule": ev.matched_rule,
        "explanation": ev.explanation,
        "missing_points": ev.missing_points,
        "incorrect_statements": ev.incorrect_statements,
        "improvement_suggestions": ev.improvement_suggestions,
        "rubric_breakdown": ev.rubric_breakdown,
    }


@router.get("/submissions")
def list_written_submissions(
    certification_id: UUID | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
) -> list[dict[str, object]]:
    stmt = (
        select(WrittenSubmission)
        .options(
            selectinload(WrittenSubmission.written_question).selectinload(
                WrittenQuestion.certification
            ),
            selectinload(WrittenSubmission.evaluation),
        )
        .order_by(WrittenSubmission.created_at.desc())
        .limit(limit)
    )
    if certification_id is not None:
        stmt = stmt.join(
            WrittenQuestion, WrittenSubmission.written_question_id == WrittenQuestion.id
        ).where(WrittenQuestion.certification_id == certification_id)
    rows = list(db.scalars(stmt).all())
    return [
        {
            "submission_id": str(s.id),
            "written_question_id": str(s.written_question_id),
            "certification_id": str(s.written_question.certification_id)
            if s.written_question
            else None,
            "certification_code": (
                s.written_question.certification.code
                if s.written_question and s.written_question.certification
                else ""
            ),
            "answer_format": s.written_question.answer_format if s.written_question else "",
            "difficulty": s.written_question.difficulty if s.written_question else "expert",
            "prompt_text": s.written_question.prompt_text if s.written_question else "",
            "user_answer": s.user_answer,
            "expected_answer": s.written_question.expected_answer if s.written_question else "",
            "accepted_alternatives": (
                s.written_question.accepted_alternatives if s.written_question else []
            ),
            "is_correct": s.evaluation.is_correct if s.evaluation else False,
            "marks_awarded": str(s.evaluation.marks_awarded) if s.evaluation else "0.00",
            "max_marks": str(s.evaluation.max_marks) if s.evaluation else "0.00",
            "percentage_score": str(s.evaluation.percentage_score) if s.evaluation else "0.00",
            "evaluation_method": s.evaluation.evaluation_method if s.evaluation else "pending",
            "explanation": s.evaluation.explanation if s.evaluation else "",
            "missing_points": s.evaluation.missing_points if s.evaluation else [],
            "incorrect_statements": s.evaluation.incorrect_statements if s.evaluation else [],
            "improvement_suggestions": s.evaluation.improvement_suggestions if s.evaluation else [],
            "created_at": s.created_at.isoformat(),
        }
        for s in rows
    ]
