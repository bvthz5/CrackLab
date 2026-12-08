"""Incorrect Question Lab (Error Review), Weak Topics, and Personalized Revision Exam routes."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.db.session import get_db
from app.exam_engine.exam_runner import build_active_exam_view
from app.exam_engine.revision_engine import create_revision_exam, list_incorrect_questions
from app.models.certifications import Certification, ExamDomain, ExamTopic
from app.models.exam import ExamSession
from app.models.performance import IncorrectQuestionRecord, RevisionExamSession, TopicPerformance
from app.models.written import WrittenQuestion, WrittenSubmission
from app.schemas.api import RevisionExamRequest

router = APIRouter(prefix="/revision", tags=["Error Review & Revision Exams"])


@router.get("/incorrect")
def get_incorrect_questions(
    certification_id: UUID | None = Query(default=None),
    topic_id: UUID | None = Query(default=None),
    difficulty: str | None = Query(default=None),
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
    if difficulty:
        records = [r for r in records if r.question and r.question.difficulty == difficulty]

    cert_map = {c.id: c.code for c in db.scalars(select(Certification)).all()}
    topic_ids = {r.topic_id for r in records if r.topic_id is not None}
    topic_map = (
        {
            t.id: t.name
            for t in db.scalars(select(ExamTopic).where(ExamTopic.id.in_(topic_ids))).all()
        }
        if topic_ids
        else {}
    )

    return [
        {
            "id": str(r.id),
            "question_id": str(r.question_id),
            "certification_id": str(r.certification_id),
            "certification_code": cert_map.get(r.certification_id, ""),
            "domain_id": str(r.question.domain_id) if r.question and r.question.domain_id else None,
            "topic_id": str(r.topic_id) if r.topic_id else None,
            "topic_name": topic_map.get(r.topic_id, "") if r.topic_id else "",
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


@router.get("/weak-topics")
def get_weak_topics(
    certification_id: UUID | None = Query(default=None),
    max_accuracy: float | None = Query(default=None, ge=0.0, le=100.0),
    db: Session = Depends(get_db),
) -> list[dict[str, object]]:
    """Return real per-topic accuracy and unresolved mistake counts ordered weakest first."""
    stmt = (
        select(TopicPerformance, ExamTopic, ExamDomain, Certification)
        .join(ExamTopic, TopicPerformance.topic_id == ExamTopic.id)
        .join(ExamDomain, ExamTopic.domain_id == ExamDomain.id)
        .join(Certification, ExamDomain.certification_id == Certification.id)
        .where(TopicPerformance.total_attempts > 0)
        .order_by(TopicPerformance.accuracy_pct.asc(), TopicPerformance.total_attempts.desc())
    )
    if certification_id is not None:
        stmt = stmt.where(Certification.id == certification_id)
    if max_accuracy is not None:
        stmt = stmt.where(TopicPerformance.accuracy_pct <= max_accuracy)

    rows = list(db.execute(stmt).all())
    unresolved_rows = db.execute(
        select(IncorrectQuestionRecord.topic_id, func.count(IncorrectQuestionRecord.id))
        .where(
            IncorrectQuestionRecord.topic_id.is_not(None),
            IncorrectQuestionRecord.is_resolved.is_(False),
        )
        .group_by(IncorrectQuestionRecord.topic_id)
    ).all()
    unresolved_by_topic: dict[UUID, int] = {
        topic_id: int(count) for topic_id, count in unresolved_rows if topic_id is not None
    }

    return [
        {
            "topic_id": str(topic.id),
            "topic_name": topic.name,
            "domain_id": str(domain.id),
            "domain_code": domain.code,
            "domain_name": domain.name,
            "certification_id": str(cert.id),
            "certification_code": cert.code,
            "total_attempts": tp.total_attempts,
            "correct_attempts": tp.correct_attempts,
            "incorrect_attempts": max(0, tp.total_attempts - tp.correct_attempts),
            "accuracy_pct": float(tp.accuracy_pct),
            "unresolved_incorrect_count": int(unresolved_by_topic.get(topic.id, 0)),
            "last_practiced_at": tp.last_practiced_at.isoformat() if tp.last_practiced_at else None,
        }
        for tp, topic, domain, cert in rows
    ]


@router.get("/sessions")
def get_revision_sessions(
    certification_id: UUID | None = Query(default=None),
    limit: int = Query(default=30, ge=1, le=100),
    db: Session = Depends(get_db),
) -> list[dict[str, object]]:
    """Return historical Mode A and Mode B personalized revision exam attempts."""
    stmt = (
        select(RevisionExamSession)
        .options(
            selectinload(RevisionExamSession.exam_session).selectinload(ExamSession.result),
            selectinload(RevisionExamSession.certification),
        )
        .order_by(RevisionExamSession.created_at.desc())
        .limit(limit)
    )
    if certification_id is not None:
        stmt = stmt.where(RevisionExamSession.certification_id == certification_id)

    rows = list(db.scalars(stmt).all())
    return [
        {
            "id": str(r.id),
            "exam_session_id": str(r.exam_session_id),
            "certification_id": str(r.certification_id),
            "certification_code": r.certification.code if r.certification else "",
            "revision_mode": r.revision_mode,
            "title": r.exam_session.title if r.exam_session else "Revision Session",
            "status": r.exam_session.status if r.exam_session else "unknown",
            "source_question_count": len(r.source_incorrect_question_ids or []),
            "percentage_score": (
                str(r.exam_session.result.percentage_score)
                if r.exam_session and r.exam_session.result
                else None
            ),
            "correct_count": (
                r.exam_session.result.correct_count
                if r.exam_session and r.exam_session.result
                else 0
            ),
            "total_questions": (
                r.exam_session.result.total_questions
                if r.exam_session and r.exam_session.result
                else 0
            ),
            "created_at": r.created_at.isoformat(),
        }
        for r in rows
    ]


@router.get("/written-unresolved")
def get_unresolved_written_questions(
    certification_id: UUID | None = Query(default=None),
    difficulty: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[dict[str, object]]:
    """Return written questions whose latest evaluated submission was incorrect."""
    stmt = (
        select(WrittenSubmission)
        .options(
            selectinload(WrittenSubmission.written_question).selectinload(
                WrittenQuestion.certification
            ),
            selectinload(WrittenSubmission.evaluation),
        )
        .order_by(WrittenSubmission.created_at.desc())
    )
    submissions = list(db.scalars(stmt).all())

    latest_by_question: dict[UUID, WrittenSubmission] = {}
    for sub in submissions:
        if sub.written_question_id not in latest_by_question:
            latest_by_question[sub.written_question_id] = sub

    results: list[dict[str, object]] = []
    for sub in latest_by_question.values():
        ev = sub.evaluation
        q = sub.written_question
        if ev is None or q is None or ev.is_correct:
            continue
        if certification_id is not None and q.certification_id != certification_id:
            continue
        if difficulty and q.difficulty != difficulty:
            continue
        results.append(
            {
                "submission_id": str(sub.id),
                "written_question_id": str(q.id),
                "certification_id": str(q.certification_id),
                "certification_code": q.certification.code if q.certification else "",
                "answer_format": q.answer_format,
                "difficulty": q.difficulty,
                "prompt_text": q.prompt_text,
                "user_answer": sub.user_answer,
                "expected_answer": q.expected_answer,
                "marks_awarded": str(ev.marks_awarded),
                "max_marks": str(ev.max_marks),
                "percentage_score": str(ev.percentage_score),
                "evaluation_method": ev.evaluation_method,
                "missing_points": ev.missing_points,
                "explanation": ev.explanation,
                "submitted_at": sub.created_at.isoformat(),
            }
        )
    return results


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
