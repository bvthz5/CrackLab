"""Timed MCQ exam runner: fresh question selection, answer-key isolation, scoring, and history."""

from __future__ import annotations

import random
from collections import defaultdict
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.ai.ollama_client import OllamaClient
from app.core.exceptions import AppError, ForbiddenError, NotFoundError
from app.exam_engine.deduplicator import get_exposed_question_ids
from app.exam_engine.mcq_generator import generate_mcq_batch
from app.models.certifications import Certification, ExamDomain, ExamTopic
from app.models.exam import (
    AnswerAttempt,
    ExamAttempt,
    ExamResult,
    ExamSession,
    ExamSessionQuestion,
    ExamTemplate,
)
from app.models.mcq import Question, QuestionSource
from app.models.performance import (
    IncorrectQuestionRecord,
    QuestionExposureHistory,
    TopicPerformance,
)


def _build_question_snapshot(question: Question) -> dict[str, Any]:
    """Capture immutable question state so future edits never corrupt historical exam records."""
    return {
        "question_id": str(question.id),
        "question_type": question.question_type,
        "difficulty": question.difficulty,
        "scenario_text": question.scenario_text,
        "question_text": question.question_text,
        "required_selections": question.required_selections,
        "max_marks": str(question.max_marks),
        "explanation": question.explanation,
        "domain_id": str(question.domain_id) if question.domain_id else None,
        "topic_id": str(question.topic_id) if question.topic_id else None,
        "options": [
            {
                "option_key": o.option_key,
                "option_text": o.option_text,
                "is_correct": o.is_correct,
                "distractor_explanation": o.distractor_explanation,
                "sort_order": o.sort_order,
            }
            for o in question.options
        ],
    }


def create_exam_session_from_questions(
    db: Session,
    *,
    certification_id: UUID,
    questions: list[Question],
    title: str,
    session_type: str = "regular",
    duration_minutes: int = 30,
    template_id: UUID | None = None,
) -> ExamSession:
    """Create ExamSession + ExamAttempt + immutable Question snapshots + exposure tracking."""
    if not questions:
        raise AppError(
            code="NO_QUESTIONS_AVAILABLE",
            message="No approved questions are available to start this examination.",
            status_code=400,
        )

    now = datetime.now(UTC)
    duration_seconds = duration_minutes * 60
    session_obj = ExamSession(
        certification_id=certification_id,
        template_id=template_id,
        title=title,
        session_type=session_type,
        status="in_progress",
        duration_seconds=duration_seconds,
        started_at=now,
        expires_at=now + timedelta(seconds=duration_seconds),
    )
    db.add(session_obj)
    db.flush()

    attempt = ExamAttempt(exam_session_id=session_obj.id, attempt_number=1, started_at=now)
    db.add(attempt)
    db.flush()

    for idx, q in enumerate(questions, start=1):
        sq = ExamSessionQuestion(
            exam_session_id=session_obj.id,
            question_id=q.id,
            display_order=idx,
            max_marks=q.max_marks,
            question_snapshot=_build_question_snapshot(q),
        )
        db.add(sq)
        db.add(
            QuestionExposureHistory(
                question_id=q.id,
                exam_session_id=session_obj.id,
                exposed_at=now,
            )
        )

    db.commit()
    db.refresh(session_obj)
    return session_obj


def start_regular_exam(
    db: Session,
    *,
    certification_id: UUID,
    question_count: int = 10,
    duration_minutes: int = 30,
    difficulty: str | None = None,
    domain_id: UUID | None = None,
    topic_id: UUID | None = None,
    template_id: UUID | None = None,
    exam_mode: str = "practice",
    exclude_previously_exposed: bool = True,
    auto_generate_if_insufficient: bool = False,
    ai_client: OllamaClient | None = None,
) -> ExamSession:
    """Assemble a fresh regular exam avoiding previously exposed questions by default."""
    cert = db.get(Certification, certification_id)
    if cert is None:
        raise NotFoundError(code="CERTIFICATION_NOT_FOUND", message="Certification not found.")

    template = db.get(ExamTemplate, template_id) if template_id else None
    stmt = (
        select(Question)
        .where(
            Question.certification_id == certification_id,
            Question.validation_status == "approved",
        )
        .options(selectinload(Question.options))
    )
    if domain_id is not None:
        stmt = stmt.where(Question.domain_id == domain_id)
    if topic_id is not None:
        stmt = stmt.where(Question.topic_id == topic_id)
    if difficulty is not None:
        stmt = stmt.where(Question.difficulty == difficulty)

    pool = list(db.scalars(stmt).all())
    if exclude_previously_exposed:
        exposed_ids = get_exposed_question_ids(db, certification_id)
        pool = [q for q in pool if q.id not in exposed_ids]

    shortfall = question_count - len(pool)
    if shortfall > 0 and auto_generate_if_insufficient:
        _batch, generated_qs = generate_mcq_batch(
            db,
            certification_id=certification_id,
            count=shortfall,
            difficulty=difficulty or (template.default_difficulty if template else "brutal"),
            domain_id=domain_id,
            topic_id=topic_id,
            template_id=template_id,
            ai_client=ai_client,
        )
        # Reload options cleanly
        for q in generated_qs:
            db.refresh(q, attribute_names=["options"])
        pool.extend(generated_qs)

    if len(pool) < question_count and not pool:
        raise AppError(
            code="INSUFFICIENT_FRESH_QUESTIONS",
            message=(
                f"No unexposed approved questions are available for {cert.code}. "
                "Generate new questions with Ollama or enable auto-generation."
            ),
            status_code=400,
        )

    random.shuffle(pool)
    selected = pool[:question_count]
    mode_labels = {
        "practice": "Practice Exam",
        "full_mock": "Full Mock Exam",
        "custom": "Custom Exam",
    }
    mode_label = mode_labels.get(exam_mode, "Practice Exam")
    return create_exam_session_from_questions(
        db,
        certification_id=certification_id,
        questions=selected,
        title=f"{cert.code} {mode_label} ({len(selected)} Questions)",
        session_type="regular",
        duration_minutes=duration_minutes,
        template_id=template_id,
    )


def build_active_exam_view(db: Session, session_id: UUID) -> dict[str, Any]:
    """Return active exam state strictly STRIPPED of correct answers, explanations, and hints."""
    stmt = (
        select(ExamSession)
        .where(ExamSession.id == session_id)
        .options(
            selectinload(ExamSession.session_questions),
            selectinload(ExamSession.attempts).selectinload(ExamAttempt.answers),
        )
    )
    session_obj = db.scalars(stmt).first()
    if session_obj is None:
        raise NotFoundError(code="EXAM_SESSION_NOT_FOUND", message="Exam session not found.")

    latest_attempt = session_obj.attempts[-1] if session_obj.attempts else None
    answers_by_sq = {
        a.session_question_id: a for a in (latest_attempt.answers if latest_attempt else [])
    }

    now = datetime.now(UTC)
    expires_at = session_obj.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=UTC)
    remaining = max(0, int((expires_at - now).total_seconds()))

    stripped_questions: list[dict[str, Any]] = []
    for sq in session_obj.session_questions:
        snap = sq.question_snapshot
        ans = answers_by_sq.get(sq.id)
        # SECURITY INVARIANT: NEVER emit is_correct, explanation, or distractor_explanation here
        stripped_questions.append(
            {
                "session_question_id": str(sq.id),
                "display_order": sq.display_order,
                "question_type": snap.get("question_type", "single_choice"),
                "difficulty": snap.get("difficulty", "brutal"),
                "scenario_text": snap.get("scenario_text"),
                "question_text": snap.get("question_text", ""),
                "required_selections": snap.get("required_selections", 1),
                "max_marks": str(sq.max_marks),
                "options": [
                    {
                        "option_key": o["option_key"],
                        "option_text": o["option_text"],
                        "sort_order": o["sort_order"],
                    }
                    for o in snap.get("options", [])
                ],
                "selected_option_keys": ans.selected_option_keys if ans else [],
                "is_flagged": ans.is_flagged if ans else False,
            }
        )

    return {
        "session_id": str(session_obj.id),
        "certification_id": str(session_obj.certification_id),
        "title": session_obj.title,
        "session_type": session_obj.session_type,
        "status": session_obj.status,
        "duration_seconds": session_obj.duration_seconds,
        "started_at": session_obj.started_at.isoformat(),
        "expires_at": session_obj.expires_at.isoformat(),
        "remaining_seconds": remaining if session_obj.status == "in_progress" else 0,
        "questions": stripped_questions,
    }


def save_exam_answer(
    db: Session,
    *,
    session_id: UUID,
    session_question_id: UUID,
    selected_option_keys: list[str],
    is_flagged: bool,
    time_spent_seconds: int = 0,
) -> AnswerAttempt:
    """Persist answer selection and review flag before submission."""
    session_obj = db.get(ExamSession, session_id)
    if session_obj is None:
        raise NotFoundError(code="EXAM_SESSION_NOT_FOUND", message="Exam session not found.")
    if session_obj.status != "in_progress":
        raise ForbiddenError(
            code="EXAM_CLOSED",
            message="Answers cannot be changed after an exam session is submitted.",
        )

    sq = db.get(ExamSessionQuestion, session_question_id)
    if sq is None or sq.exam_session_id != session_id:
        raise NotFoundError(code="SESSION_QUESTION_NOT_FOUND", message="Question not in session.")

    attempt = db.scalars(
        select(ExamAttempt)
        .where(ExamAttempt.exam_session_id == session_id)
        .order_by(ExamAttempt.attempt_number.desc())
    ).first()
    if attempt is None:
        attempt = ExamAttempt(exam_session_id=session_id, attempt_number=1)
        db.add(attempt)
        db.flush()

    normalized_keys = sorted({k.strip().upper() for k in selected_option_keys if k.strip()})
    ans = db.scalars(
        select(AnswerAttempt).where(
            AnswerAttempt.exam_attempt_id == attempt.id,
            AnswerAttempt.session_question_id == session_question_id,
        )
    ).first()

    if ans is None:
        ans = AnswerAttempt(
            exam_attempt_id=attempt.id,
            session_question_id=session_question_id,
            selected_option_keys=normalized_keys,
            is_answered=bool(normalized_keys),
            is_flagged=is_flagged,
            time_spent_seconds=time_spent_seconds,
        )
        db.add(ans)
    else:
        ans.selected_option_keys = normalized_keys
        ans.is_answered = bool(normalized_keys)
        ans.is_flagged = is_flagged
        ans.time_spent_seconds = time_spent_seconds

    db.commit()
    db.refresh(ans)
    return ans


def submit_exam_session(
    db: Session, *, session_id: UUID, timed_out: bool = False
) -> dict[str, Any]:
    """Idempotently score an exam on the backend, update TopicPerformance & IncorrectQuestionRecords."""
    stmt = (
        select(ExamSession)
        .where(ExamSession.id == session_id)
        .options(
            selectinload(ExamSession.session_questions),
            selectinload(ExamSession.attempts).selectinload(ExamAttempt.answers),
            selectinload(ExamSession.result),
        )
    )
    session_obj = db.scalars(stmt).first()
    if session_obj is None:
        raise NotFoundError(code="EXAM_SESSION_NOT_FOUND", message="Exam session not found.")

    if session_obj.status in ("submitted", "timed_out") and session_obj.result is not None:
        return get_exam_review_payload(db, session_id)

    now = datetime.now(UTC)
    attempt = session_obj.attempts[-1] if session_obj.attempts else None
    if attempt is None:
        attempt = ExamAttempt(exam_session_id=session_obj.id, attempt_number=1, started_at=now)
        db.add(attempt)
        db.flush()

    answers_by_sq = {a.session_question_id: a for a in attempt.answers}

    total_questions = len(session_obj.session_questions)
    answered_count = 0
    correct_count = 0
    incorrect_count = 0
    raw_score = Decimal("0.00")
    max_score = Decimal("0.00")

    domain_stats: dict[str, dict[str, Any]] = defaultdict(
        lambda: {
            "name": "General",
            "total": 0,
            "correct": 0,
            "raw": Decimal("0"),
            "max": Decimal("0"),
        }
    )
    topic_stats: dict[str, dict[str, Any]] = defaultdict(
        lambda: {"name": "General", "total": 0, "correct": 0}
    )

    domain_cache: dict[str, str] = {}
    topic_cache: dict[str, str] = {}

    for sq in session_obj.session_questions:
        snap = sq.question_snapshot
        options = snap.get("options", [])
        correct_keys = sorted(o["option_key"] for o in options if o.get("is_correct"))
        ans = answers_by_sq.get(sq.id)
        if ans is None:
            ans = AnswerAttempt(
                exam_attempt_id=attempt.id,
                session_question_id=sq.id,
                selected_option_keys=[],
                is_answered=False,
                is_flagged=False,
            )
            db.add(ans)

        selected_keys = sorted(ans.selected_option_keys or [])
        if selected_keys:
            answered_count += 1

        is_correct = bool(selected_keys) and selected_keys == correct_keys
        marks = sq.max_marks if is_correct else Decimal("0.00")
        ans.is_correct = is_correct
        ans.marks_awarded = marks

        max_score += sq.max_marks
        raw_score += marks
        if is_correct:
            correct_count += 1
        else:
            incorrect_count += 1

        # Update QuestionExposureHistory outcome
        exposure = db.scalars(
            select(QuestionExposureHistory).where(
                QuestionExposureHistory.question_id == sq.question_id,
                QuestionExposureHistory.exam_session_id == session_obj.id,
            )
        ).first()
        if exposure is not None:
            exposure.was_correct = is_correct

        # Domain & Topic aggregation
        d_id_str = snap.get("domain_id") or "unassigned"
        if d_id_str != "unassigned" and d_id_str not in domain_cache:
            dom = db.get(ExamDomain, UUID(d_id_str))
            domain_cache[d_id_str] = dom.name if dom else "General"
        d_stat = domain_stats[d_id_str]
        d_stat["name"] = domain_cache.get(d_id_str, "General")
        d_stat["total"] += 1
        d_stat["raw"] += marks
        d_stat["max"] += sq.max_marks
        if is_correct:
            d_stat["correct"] += 1

        t_id_str = snap.get("topic_id") or "unassigned"
        if t_id_str != "unassigned":
            topic_uuid = UUID(t_id_str)
            if t_id_str not in topic_cache:
                top = db.get(ExamTopic, topic_uuid)
                topic_cache[t_id_str] = top.name if top else "General"
            t_stat = topic_stats[t_id_str]
            t_stat["name"] = topic_cache[t_id_str]
            t_stat["total"] += 1
            if is_correct:
                t_stat["correct"] += 1

            # Update persistent TopicPerformance
            tp = db.scalars(
                select(TopicPerformance).where(TopicPerformance.topic_id == topic_uuid)
            ).first()
            if tp is None:
                tp = TopicPerformance(
                    topic_id=topic_uuid,
                    total_attempts=1,
                    correct_attempts=1 if is_correct else 0,
                    accuracy_pct=Decimal("100.00") if is_correct else Decimal("0.00"),
                    last_practiced_at=now,
                )
                db.add(tp)
            else:
                tp.total_attempts += 1
                if is_correct:
                    tp.correct_attempts += 1
                tp.accuracy_pct = (
                    (Decimal(tp.correct_attempts) / Decimal(tp.total_attempts)) * Decimal("100")
                ).quantize(Decimal("0.01"))
                tp.last_practiced_at = now

        # Persistent Incorrect Question Record (NEVER deleted when later answered correctly)
        inc_rec = db.scalars(
            select(IncorrectQuestionRecord).where(
                IncorrectQuestionRecord.question_id == sq.question_id
            )
        ).first()
        if not is_correct:
            if inc_rec is None:
                db.add(
                    IncorrectQuestionRecord(
                        question_id=sq.question_id,
                        certification_id=session_obj.certification_id,
                        topic_id=UUID(t_id_str) if t_id_str != "unassigned" else None,
                        last_selected_keys=selected_keys,
                        correct_option_keys=correct_keys,
                        times_wrong=1,
                        is_resolved=False,
                        first_wrong_at=now,
                        last_wrong_at=now,
                    )
                )
            else:
                inc_rec.times_wrong += 1
                inc_rec.last_selected_keys = selected_keys
                inc_rec.correct_option_keys = correct_keys
                inc_rec.is_resolved = False
                inc_rec.resolved_at = None
                inc_rec.last_wrong_at = now
        elif inc_rec is not None:
            # Preserve historical wrong count; mark current mastery as resolved
            inc_rec.times_retried_correctly += 1
            inc_rec.is_resolved = True
            inc_rec.resolved_at = now

    pct = (
        ((raw_score / max_score) * Decimal("100")).quantize(Decimal("0.01"))
        if max_score > 0
        else Decimal("0.00")
    )

    domain_breakdown = [
        {
            "domain_id": None if k == "unassigned" else k,
            "domain_name": v["name"],
            "total": v["total"],
            "correct": v["correct"],
            "percentage": float(
                ((v["raw"] / v["max"]) * Decimal("100")).quantize(Decimal("0.01"))
                if v["max"] > 0
                else Decimal("0.00")
            ),
        }
        for k, v in domain_stats.items()
    ]
    topic_breakdown = [
        {
            "topic_id": k,
            "topic_name": v["name"],
            "total": v["total"],
            "correct": v["correct"],
            "percentage": round((v["correct"] / v["total"]) * 100.0, 2) if v["total"] else 0.0,
        }
        for k, v in topic_stats.items()
    ]
    weak_areas = [t for t in topic_breakdown if t["percentage"] < 70.0]
    recommendations = [
        f"Review Notes and run a Mode B Fresh Revision Exam on weak topic: {w['topic_name']} ({w['percentage']}%)."
        for w in weak_areas
    ]
    if not recommendations and incorrect_count > 0:
        recommendations.append(
            f"Review {incorrect_count} incorrect question(s) in Error Review and retry unresolved mistakes."
        )

    started_at = session_obj.started_at
    if started_at.tzinfo is None:
        started_at = started_at.replace(tzinfo=UTC)
    attempt.completed_at = now
    attempt.time_taken_seconds = max(0, int((now - started_at).total_seconds()))

    session_obj.status = "timed_out" if timed_out else "submitted"
    session_obj.submitted_at = now

    result = ExamResult(
        exam_session_id=session_obj.id,
        total_questions=total_questions,
        answered_count=answered_count,
        unanswered_count=total_questions - answered_count,
        correct_count=correct_count,
        incorrect_count=incorrect_count,
        raw_score=raw_score,
        max_score=max_score,
        percentage_score=pct,
        domain_breakdown=domain_breakdown,
        topic_breakdown=topic_breakdown,
        weak_areas=weak_areas,
        revision_recommendations=recommendations,
    )
    db.add(result)
    db.commit()
    db.expire_all()
    return get_exam_review_payload(db, session_id)


def get_exam_review_payload(db: Session, session_id: UUID) -> dict[str, Any]:
    """Return full post-submission results, answer keys, explanations, and distractor rationales."""
    stmt = (
        select(ExamSession)
        .where(ExamSession.id == session_id)
        .options(
            selectinload(ExamSession.session_questions),
            selectinload(ExamSession.attempts).selectinload(ExamAttempt.answers),
            selectinload(ExamSession.result),
        )
    )
    session_obj = db.scalars(stmt).first()
    if session_obj is None:
        raise NotFoundError(code="EXAM_SESSION_NOT_FOUND", message="Exam session not found.")
    if session_obj.status == "in_progress" or session_obj.result is None:
        raise ForbiddenError(
            code="EXAM_IN_PROGRESS",
            message="Correct answers and explanations are hidden until the exam is submitted.",
        )

    latest_attempt = session_obj.attempts[-1] if session_obj.attempts else None
    answers_by_sq = {
        a.session_question_id: a for a in (latest_attempt.answers if latest_attempt else [])
    }

    q_ids = [sq.question_id for sq in session_obj.session_questions]
    sources_by_q: dict[UUID, list[dict[str, Any]]] = defaultdict(list)
    if q_ids:
        for src in db.scalars(
            select(QuestionSource).where(QuestionSource.question_id.in_(q_ids))
        ).all():
            sources_by_q[src.question_id].append(
                {
                    "source_title": src.source_title,
                    "source_url_or_path": src.source_url_or_path,
                    "is_inferred": src.is_inferred,
                }
            )

    difficulty_counts: dict[str, dict[str, int]] = defaultdict(lambda: {"total": 0, "correct": 0})
    review_items: list[dict[str, Any]] = []
    for sq in session_obj.session_questions:
        snap = sq.question_snapshot
        ans = answers_by_sq.get(sq.id)
        is_corr = bool(ans.is_correct) if ans else False
        diff = str(snap.get("difficulty") or "brutal")
        difficulty_counts[diff]["total"] += 1
        if is_corr:
            difficulty_counts[diff]["correct"] += 1

        review_items.append(
            {
                "session_question_id": str(sq.id),
                "question_id": str(sq.question_id),
                "display_order": sq.display_order,
                "question_type": snap.get("question_type"),
                "difficulty": diff,
                "scenario_text": snap.get("scenario_text"),
                "question_text": snap.get("question_text"),
                "selected_option_keys": ans.selected_option_keys if ans else [],
                "is_correct": is_corr,
                "marks_awarded": str(
                    ans.marks_awarded if ans and ans.marks_awarded is not None else "0.00"
                ),
                "max_marks": str(sq.max_marks),
                "explanation": snap.get("explanation", ""),
                "options": snap.get("options", []),
                "source_references": sources_by_q.get(sq.question_id, []),
            }
        )

    difficulty_breakdown = [
        {
            "difficulty": diff,
            "total": stats["total"],
            "correct": stats["correct"],
            "percentage": round((stats["correct"] / stats["total"]) * 100.0, 2)
            if stats["total"]
            else 0.0,
        }
        for diff, stats in difficulty_counts.items()
    ]

    res = session_obj.result
    return {
        "session_id": str(session_obj.id),
        "title": session_obj.title,
        "session_type": session_obj.session_type,
        "status": session_obj.status,
        "submitted_at": session_obj.submitted_at.isoformat() if session_obj.submitted_at else None,
        "summary": {
            "total_questions": res.total_questions,
            "answered_count": res.answered_count,
            "unanswered_count": res.unanswered_count,
            "correct_count": res.correct_count,
            "incorrect_count": res.incorrect_count,
            "raw_score": str(res.raw_score),
            "max_score": str(res.max_score),
            "percentage_score": str(res.percentage_score),
            "score_disclaimer": res.score_disclaimer,
            "domain_breakdown": res.domain_breakdown,
            "topic_breakdown": res.topic_breakdown,
            "difficulty_breakdown": difficulty_breakdown,
            "weak_areas": res.weak_areas,
            "revision_recommendations": res.revision_recommendations,
        },
        "questions": review_items,
    }
