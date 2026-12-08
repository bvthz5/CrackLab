"""Dashboard analytics aggregator for CrackLab."""

from __future__ import annotations

from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.models.certifications import Certification, ExamDomain, ExamTopic
from app.models.exam import ExamResult, ExamSession
from app.models.mcq import Question
from app.models.performance import IncorrectQuestionRecord, TopicPerformance
from app.models.resources import Note, Resource
from app.models.written import WrittenQuestion


def get_dashboard_summary(db: Session) -> dict[str, Any]:
    """Compute real-time CrackLab dashboard metrics from PostgreSQL."""
    certs = list(
        db.scalars(
            select(Certification)
            .options(selectinload(Certification.domains).selectinload(ExamDomain.topics))
            .order_by(Certification.code)
        ).all()
    )

    total_exams_completed = (
        db.scalar(
            select(func.count(ExamSession.id)).where(
                ExamSession.status.in_(["submitted", "timed_out"])
            )
        )
        or 0
    )
    avg_score = db.scalar(select(func.avg(ExamResult.percentage_score)))
    avg_practice_score = round(float(avg_score), 2) if avg_score is not None else 0.0

    total_incorrect = db.scalar(select(func.count(IncorrectQuestionRecord.id))) or 0
    unresolved_incorrect = (
        db.scalar(
            select(func.count(IncorrectQuestionRecord.id)).where(
                IncorrectQuestionRecord.is_resolved.is_(False)
            )
        )
        or 0
    )
    resolved_incorrect = total_incorrect - unresolved_incorrect
    revision_progress_pct = (
        round((resolved_incorrect / total_incorrect) * 100.0, 1) if total_incorrect > 0 else 100.0
    )

    recent_sessions = list(
        db.scalars(
            select(ExamSession)
            .options(selectinload(ExamSession.result), selectinload(ExamSession.certification))
            .order_by(ExamSession.started_at.desc())
            .limit(8)
        ).all()
    )
    recent_exam_history = [
        {
            "session_id": str(s.id),
            "certification_code": s.certification.code if s.certification else "",
            "title": s.title,
            "session_type": s.session_type,
            "status": s.status,
            "started_at": s.started_at.isoformat(),
            "percentage_score": float(s.result.percentage_score) if s.result else None,
            "total_questions": s.result.total_questions if s.result else 0,
        }
        for s in recent_sessions
    ]

    weak_rows = list(
        db.execute(
            select(TopicPerformance, ExamTopic)
            .join(ExamTopic, TopicPerformance.topic_id == ExamTopic.id)
            .where(TopicPerformance.total_attempts > 0)
            .order_by(TopicPerformance.accuracy_pct.asc(), TopicPerformance.total_attempts.desc())
            .limit(6)
        ).all()
    )
    weak_topics = [
        {
            "topic_id": str(tp.topic_id),
            "topic_name": topic.name,
            "total_attempts": tp.total_attempts,
            "correct_attempts": tp.correct_attempts,
            "accuracy_pct": float(tp.accuracy_pct),
        }
        for tp, topic in weak_rows
    ]

    cert_cards: list[dict[str, Any]] = []
    for cert in certs:
        q_count = (
            db.scalar(
                select(func.count(Question.id)).where(
                    Question.certification_id == cert.id,
                    Question.validation_status == "approved",
                )
            )
            or 0
        )
        note_count = (
            db.scalar(select(func.count(Note.id)).where(Note.certification_id == cert.id)) or 0
        )
        written_count = (
            db.scalar(
                select(func.count(WrittenQuestion.id)).where(
                    WrittenQuestion.certification_id == cert.id
                )
            )
            or 0
        )
        resource_count = (
            db.scalar(select(func.count(Resource.id)).where(Resource.certification_id == cert.id))
            or 0
        )
        cert_cards.append(
            {
                "id": str(cert.id),
                "code": cert.code,
                "title": cert.title,
                "level": cert.level,
                "description": cert.description,
                "official_study_guide_url": cert.official_study_guide_url,
                "retirement_date": cert.retirement_date.isoformat()
                if cert.retirement_date
                else None,
                "successor_notes": cert.successor_notes,
                "domain_count": len(cert.domains),
                "approved_mcq_count": q_count,
                "written_question_count": written_count,
                "note_count": note_count,
                "resource_count": resource_count,
            }
        )

    return {
        "certifications": cert_cards,
        "total_exams_completed": total_exams_completed,
        "average_practice_score": avg_practice_score,
        "incorrect_question_count": total_incorrect,
        "unresolved_incorrect_count": unresolved_incorrect,
        "resolved_incorrect_count": resolved_incorrect,
        "revision_progress_pct": revision_progress_pct,
        "recent_exam_history": recent_exam_history,
        "weak_topics": weak_topics,
    }
