"""Incorrect Question Lab (Error Review) & Personalized Revision Exam routes."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.exam_engine.exam_runner import build_active_exam_view
from app.exam_engine.revision_engine import create_revision_exam, list_incorrect_questions
from app.schemas.api import RevisionExamRequest

router = APIRouter(prefix="/revision", tags=["Error Review & Revision Exams"])


@router.get("/incorrect")
def get_incorrect_questions(
    certification_id: UUID | None = Query(default=None),
    topic_id: UUID | None = Query(default=None),
    only_unresolved: bool = Query(default=False),
    min_times_wrong: int = Query(default=1, ge=1),
    db: Session = Depends(get_db),
) -> list[dict[str, object]]:
    """Return persistent Error Review history with explanations and mastery status."""
    records = list_incorrect_questions(
        db,
        certification_id=certification_id,
        topic_id=topic_id,
        only_unresolved=only_unresolved,
        min_times_wrong=min_times_wrong,
    )
    return [
        {
            "id": str(r.id),
            "question_id": str(r.question_id),
            "certification_id": str(r.certification_id),
            "topic_id": str(r.topic_id) if r.topic_id else None,
            "question_text": r.question.question_text if r.question else "",
            "scenario_text": r.question.scenario_text if r.question else None,
            "difficulty": r.question.difficulty if r.question else "brutal",
            "last_selected_keys": r.last_selected_keys,
            "correct_option_keys": r.correct_option_keys,
            "explanation": r.question.explanation if r.question else "",
            "options": [
                {
                    "option_key": o.option_key,
                    "option_text": o.option_text,
                    "is_correct": o.is_correct,
                    "distractor_explanation": o.distractor_explanation,
                }
                for o in (r.question.options if r.question else [])
            ],
            "times_wrong": r.times_wrong,
            "times_retried_correctly": r.times_retried_correctly,
            "is_resolved": r.is_resolved,
            "first_wrong_at": r.first_wrong_at.isoformat(),
            "last_wrong_at": r.last_wrong_at.isoformat(),
            "resolved_at": r.resolved_at.isoformat() if r.resolved_at else None,
        }
        for r in records
    ]


@router.post("/exams/start", status_code=status.HTTP_201_CREATED)
def start_revision_exam(
    payload: RevisionExamRequest,
    db: Session = Depends(get_db),
) -> dict[str, object]:
    """Start Mode A (original incorrect questions) or Mode B (fresh AI questions on mistakes)."""
    session_obj = create_revision_exam(
        db,
        certification_id=payload.certification_id,
        revision_mode=payload.revision_mode,
        only_unresolved=payload.only_unresolved,
        topic_id=payload.topic_id,
        domain_id=payload.domain_id,
        min_times_wrong=payload.min_times_wrong,
        question_count=payload.question_count,
        duration_minutes=payload.duration_minutes,
        question_ids=payload.question_ids or None,
    )
    return build_active_exam_view(db, session_obj.id)
