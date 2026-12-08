"""Dashboard analytics aggregator for CrackLab."""

from __future__ import annotations

from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.models.certifications import Certification, ExamDomain, ExamTopic
from app.models.exam import AnswerAttempt, ExamResult, ExamSession
from app.models.mcq import Question
from app.models.performance import IncorrectQuestionRecord, RevisionExamSession, TopicPerformance
from app.models.resources import Note, Resource
from app.models.written import WrittenQuestion, WrittenSubmission


def get_dashboard_summary(db: Session) -> dict[str, Any]:
    """Compute real-time CrackLab dashboard metrics from PostgreSQL."""
    certs = list(
        db.scalars(
            select(Certification)
            .options(selectinload(Certification.domains).selectinload(ExamDomain.topics))
            .order_by(Certification.code)
        ).all()
    )
    cert_code_by_id = {c.id: c.code for c in certs}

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

    mcq_answers_attempted = (
        db.scalar(
            select(func.count(AnswerAttempt.id)).where(AnswerAttempt.is_answered.is_(True))
        )
        or 0
    )
    written_answers_attempted = db.scalar(select(func.count(WrittenSubmission.id))) or 0
    total_questions_attempted = mcq_answers_attempted + written_answers_attempted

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

    notes_needing_revision = (
        db.scalar(
            select(func.count(Note.id)).where(Note.revision_status == "needs_revision")
        )
        or 0
    )
    weak_topic_count = (
        db.scalar(
            select(func.count(TopicPerformance.id)).where(
                TopicPerformance.total_attempts > 0,
                TopicPerformance.accuracy_pct < 70,
            )
        )
        or 0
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
            select(TopicPerformance, ExamTopic, ExamDomain)
            .join(ExamTopic, TopicPerformance.topic_id == ExamTopic.id)
            .join(ExamDomain, ExamTopic.domain_id == ExamDomain.id)
            .where(TopicPerformance.total_attempts > 0)
            .order_by(TopicPerformance.accuracy_pct.asc(), TopicPerformance.total_attempts.desc())
            .limit(6)
        ).all()
    )
    weak_topics = [
        {
            "topic_id": str(tp.topic_id),
            "topic_name": topic.name,
            "domain_name": domain.name,
            "certification_code": cert_code_by_id.get(domain.certification_id, ""),
            "total_attempts": tp.total_attempts,
            "correct_attempts": tp.correct_attempts,
            "accuracy_pct": float(tp.accuracy_pct),
        }
        for tp, topic, domain in weak_rows
    ]

    # Unified real recent activity timeline (exams, notes, resources, revision sessions)
    activity_items: list[dict[str, Any]] = []
    for s in recent_sessions[:5]:
        is_rev = s.session_type != "regular"
        score_str = (
            f"{float(s.result.percentage_score):.0f}%"
            if s.result
            else s.status.replace("_", " ")
        )
        activity_items.append(
            {
                "type": "revision" if is_rev else "exam",
                "id": str(s.id),
                "title": s.title,
                "subtitle": f"{s.certification.code if s.certification else ''} · {score_str}",
                "timestamp": (s.submitted_at or s.started_at).isoformat(),
                "href": "/exam-history",
            }
        )

    recent_notes = list(db.scalars(select(Note).order_by(Note.updated_at.desc()).limit(5)).all())
    for n in recent_notes:
        activity_items.append(
            {
                "type": "note",
                "id": str(n.id),
                "title": n.title,
                "subtitle": f"{cert_code_by_id.get(n.certification_id, '')} · {n.revision_status.replace('_', ' ')}",
                "timestamp": n.updated_at.isoformat(),
                "href": f"/notes?noteId={n.id}&certId={n.certification_id}",
            }
        )

    recent_resources = list(
        db.scalars(select(Resource).order_by(Resource.created_at.desc()).limit(5)).all()
    )
    for r in recent_resources:
        cert_prefix = (
            cert_code_by_id.get(r.certification_id, "Library") if r.certification_id else "Library"
        )
        activity_items.append(
            {
                "type": "resource",
                "id": str(r.id),
                "title": r.title,
                "subtitle": f"{cert_prefix} · {r.resource_type.upper()} · {r.processing_status}",
                "timestamp": r.created_at.isoformat(),
                "href": "/resources",
            }
        )

    recent_revisions = list(
        db.scalars(
            select(RevisionExamSession)
            .options(selectinload(RevisionExamSession.exam_session))
            .order_by(RevisionExamSession.created_at.desc())
            .limit(4)
        ).all()
    )
    seen_session_ids = {item["id"] for item in activity_items if item["type"] in ("exam", "revision")}
    for rev in recent_revisions:
        if str(rev.exam_session_id) in seen_session_ids:
            continue
        mode_label = (
            "Mode A (Original Errors)"
            if rev.revision_mode == "mode_a_original_errors"
            else "Mode B (Fresh AI Scenarios)"
        )
        activity_items.append(
            {
                "type": "revision",
                "id": str(rev.id),
                "title": rev.exam_session.title if rev.exam_session else mode_label,
                "subtitle": f"{cert_code_by_id.get(rev.certification_id, '')} · {mode_label}",
                "timestamp": rev.created_at.isoformat(),
                "href": "/revision-center",
            }
        )

    activity_items.sort(key=lambda item: item["timestamp"], reverse=True)
    recent_activity = activity_items[:10]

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
        understood_note_count = (
            db.scalar(
                select(func.count(Note.id)).where(
                    Note.certification_id == cert.id,
                    Note.revision_status == "understood",
                )
            )
            or 0
        )
        needs_revision_note_count = (
            db.scalar(
                select(func.count(Note.id)).where(
                    Note.certification_id == cert.id,
                    Note.revision_status == "needs_revision",
                )
            )
            or 0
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
        exam_attempts_count = (
            db.scalar(
                select(func.count(ExamSession.id)).where(
                    ExamSession.certification_id == cert.id,
                    ExamSession.status.in_(["submitted", "timed_out"]),
                )
            )
            or 0
        )
        cert_avg = db.scalar(
            select(func.avg(ExamResult.percentage_score))
            .join(ExamSession, ExamResult.exam_session_id == ExamSession.id)
            .where(ExamSession.certification_id == cert.id)
        )
        cert_unresolved_incorrect = (
            db.scalar(
                select(func.count(IncorrectQuestionRecord.id)).where(
                    IncorrectQuestionRecord.certification_id == cert.id,
                    IncorrectQuestionRecord.is_resolved.is_(False),
                )
            )
            or 0
        )
        note_domain_ids = set(
            db.scalars(
                select(Note.domain_id).where(
                    Note.certification_id == cert.id,
                    Note.domain_id.is_not(None),
                )
            ).all()
        )
        mcq_domain_ids = set(
            db.scalars(
                select(Question.domain_id).where(
                    Question.certification_id == cert.id,
                    Question.validation_status == "approved",
                    Question.domain_id.is_not(None),
                )
            ).all()
        )
        domains_covered_count = len(note_domain_ids | mcq_domain_ids)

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
                "domains_covered_count": domains_covered_count,
                "approved_mcq_count": q_count,
                "written_question_count": written_count,
                "note_count": note_count,
                "understood_note_count": understood_note_count,
                "needs_revision_note_count": needs_revision_note_count,
                "resource_count": resource_count,
                "exam_attempts_count": exam_attempts_count,
                "average_score": round(float(cert_avg), 1) if cert_avg is not None else None,
                "unresolved_incorrect_count": cert_unresolved_incorrect,
            }
        )

    return {
        "certifications": cert_cards,
        "total_exams_completed": total_exams_completed,
        "average_practice_score": avg_practice_score,
        "total_questions_attempted": total_questions_attempted,
        "incorrect_question_count": total_incorrect,
        "unresolved_incorrect_count": unresolved_incorrect,
        "resolved_incorrect_count": resolved_incorrect,
        "revision_progress_pct": revision_progress_pct,
        "notes_needing_revision_count": notes_needing_revision,
        "topics_needing_revision_count": weak_topic_count + notes_needing_revision,
        "recent_exam_history": recent_exam_history,
        "recent_activity": recent_activity,
        "weak_topics": weak_topics,
    }
