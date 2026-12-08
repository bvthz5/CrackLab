"""Incorrect Question Lab & Personalized Revision Exam Generator (Mode A & Mode B)."""

from __future__ import annotations

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.ai.ollama_client import OllamaClient
from app.core.exceptions import AppError, NotFoundError
from app.exam_engine.exam_runner import create_exam_session_from_questions
from app.exam_engine.mcq_generator import generate_mcq_batch
from app.models.certifications import Certification, ExamTopic
from app.models.exam import ExamSession
from app.models.mcq import Question
from app.models.performance import IncorrectQuestionRecord, RevisionExamSession


def list_incorrect_questions(
    db: Session,
    *,
    certification_id: UUID | None = None,
    topic_id: UUID | None = None,
    only_unresolved: bool = False,
    min_times_wrong: int = 1,
) -> list[IncorrectQuestionRecord]:
    stmt = (
        select(IncorrectQuestionRecord)
        .options(selectinload(IncorrectQuestionRecord.question).selectinload(Question.options))
        .where(IncorrectQuestionRecord.times_wrong >= min_times_wrong)
        .order_by(
            IncorrectQuestionRecord.is_resolved.asc(),
            IncorrectQuestionRecord.times_wrong.desc(),
            IncorrectQuestionRecord.last_wrong_at.desc(),
        )
    )
    if certification_id is not None:
        stmt = stmt.where(IncorrectQuestionRecord.certification_id == certification_id)
    if topic_id is not None:
        stmt = stmt.where(IncorrectQuestionRecord.topic_id == topic_id)
    if only_unresolved:
        stmt = stmt.where(IncorrectQuestionRecord.is_resolved.is_(False))
    return list(db.scalars(stmt).all())


def create_revision_exam(
    db: Session,
    *,
    certification_id: UUID,
    revision_mode: str,
    only_unresolved: bool = True,
    topic_id: UUID | None = None,
    domain_id: UUID | None = None,
    min_times_wrong: int = 1,
    question_count: int = 10,
    duration_minutes: int = 25,
    question_ids: list[UUID] | None = None,
    ai_client: OllamaClient | None = None,
) -> ExamSession:
    """Create Mode A (original error questions) or Mode B (fresh AI questions on mistakes)."""
    cert = db.get(Certification, certification_id)
    if cert is None:
        raise NotFoundError(code="CERTIFICATION_NOT_FOUND", message="Certification not found.")

    if revision_mode not in ("mode_a_original_errors", "mode_b_fresh_on_mistakes"):
        raise AppError(
            code="INVALID_REVISION_MODE",
            message="revision_mode must be 'mode_a_original_errors' or 'mode_b_fresh_on_mistakes'.",
        )

    records = list_incorrect_questions(
        db,
        certification_id=certification_id,
        topic_id=topic_id,
        only_unresolved=only_unresolved,
        min_times_wrong=min_times_wrong,
    )
    if domain_id is not None:
        records = [r for r in records if r.question and r.question.domain_id == domain_id]
    if question_ids:
        target_set = set(question_ids)
        records = [r for r in records if r.question_id in target_set]

    if not records:
        raise AppError(
            code="NO_INCORRECT_QUESTIONS",
            message="No matching incorrect questions found to build this revision exam.",
        )

    source_ids = [str(r.question_id) for r in records[:question_count]]

    if revision_mode == "mode_a_original_errors":
        selected_questions = [
            r.question for r in records[:question_count] if r.question is not None
        ]
        session_obj = create_exam_session_from_questions(
            db,
            certification_id=certification_id,
            questions=selected_questions,
            title=f"{cert.code} Revision Exam — Mode A (Original Errors)",
            session_type="revision_original",
            duration_minutes=duration_minutes,
        )
    else:
        # Mode B: Generate genuinely new questions testing the SAME concepts with new scenarios
        avoid_texts = [r.question.question_text for r in records if r.question is not None]
        focus_concepts: list[str] = []
        for r in records[:question_count]:
            if r.topic_id:
                topic_obj = db.get(ExamTopic, r.topic_id)
                if topic_obj and topic_obj.name not in focus_concepts:
                    focus_concepts.append(topic_obj.name)
            if r.question:
                focus_concepts.append(r.question.explanation[:140])

        _batch, fresh_questions = generate_mcq_batch(
            db,
            certification_id=certification_id,
            count=min(question_count, max(1, len(records))),
            difficulty="brutal",
            domain_id=domain_id,
            topic_id=topic_id,
            avoid_question_texts=avoid_texts,
            focus_concepts=focus_concepts[:8],
            ai_client=ai_client,
        )
        if not fresh_questions:
            raise AppError(
                code="REVISION_GENERATION_EMPTY",
                message="AI did not produce any unique validated questions for Mode B revision.",
            )
        for q in fresh_questions:
            db.refresh(q, attribute_names=["options"])

        session_obj = create_exam_session_from_questions(
            db,
            certification_id=certification_id,
            questions=fresh_questions,
            title=f"{cert.code} Revision Exam — Mode B (Fresh Scenarios on Mistakes)",
            session_type="revision_fresh",
            duration_minutes=duration_minutes,
        )

    db.add(
        RevisionExamSession(
            exam_session_id=session_obj.id,
            certification_id=certification_id,
            revision_mode=revision_mode,
            selection_criteria={
                "only_unresolved": only_unresolved,
                "topic_id": str(topic_id) if topic_id else None,
                "domain_id": str(domain_id) if domain_id else None,
                "min_times_wrong": min_times_wrong,
            },
            source_incorrect_question_ids=source_ids,
        )
    )
    db.commit()
    db.refresh(session_obj)
    return session_obj
