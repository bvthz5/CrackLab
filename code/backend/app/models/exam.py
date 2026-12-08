"""Exam engine models (6 tables): templates, sessions, session_questions, attempts, answers, results."""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import TYPE_CHECKING, Any
from uuid import UUID

from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    SmallInteger,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.certifications import Certification
    from app.models.mcq import Question, QuestionGenerationBatch
    from app.models.performance import QuestionExposureHistory, RevisionExamSession


class ExamTemplate(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Analyzed examination template defining format, difficulty, option count, and domain weights."""

    __tablename__ = "exam_templates"

    certification_id: Mapped[UUID] = mapped_column(
        ForeignKey("certifications.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(180), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    source_resource_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("resources.id", ondelete="SET NULL"), nullable=True
    )
    default_question_count: Mapped[int] = mapped_column(SmallInteger, nullable=False, default=20)
    duration_minutes: Mapped[int] = mapped_column(SmallInteger, nullable=False, default=45)
    default_difficulty: Mapped[str] = mapped_column(String(20), nullable=False, default="brutal")
    allowed_formats: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    analysis_profile: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)

    certification: Mapped[Certification] = relationship(back_populates="exam_templates")
    generation_batches: Mapped[list[QuestionGenerationBatch]] = relationship(
        back_populates="template"
    )
    exam_sessions: Mapped[list[ExamSession]] = relationship(back_populates="template")


class ExamSession(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "exam_sessions"
    __table_args__ = (
        CheckConstraint(
            "session_type IN ('regular', 'revision_original', 'revision_fresh')",
            name="exam_session_type_valid",
        ),
        CheckConstraint(
            "status IN ('in_progress', 'submitted', 'timed_out', 'abandoned')",
            name="exam_session_status_valid",
        ),
        Index("ix_exam_sessions_cert_status", "certification_id", "status", "started_at"),
    )

    certification_id: Mapped[UUID] = mapped_column(
        ForeignKey("certifications.id", ondelete="RESTRICT"), nullable=False
    )
    template_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("exam_templates.id", ondelete="SET NULL"), nullable=True
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    session_type: Mapped[str] = mapped_column(String(24), nullable=False, default="regular")
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="in_progress")
    duration_seconds: Mapped[int] = mapped_column(Integer, nullable=False, default=1800)
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    certification: Mapped[Certification] = relationship(back_populates="exam_sessions")
    template: Mapped[ExamTemplate | None] = relationship(back_populates="exam_sessions")
    session_questions: Mapped[list[ExamSessionQuestion]] = relationship(
        back_populates="exam_session",
        cascade="all, delete-orphan",
        order_by="ExamSessionQuestion.display_order",
    )
    attempts: Mapped[list[ExamAttempt]] = relationship(
        back_populates="exam_session", cascade="all, delete-orphan"
    )
    result: Mapped[ExamResult | None] = relationship(
        back_populates="exam_session", uselist=False, cascade="all, delete-orphan"
    )
    exposures: Mapped[list[QuestionExposureHistory]] = relationship(back_populates="exam_session")
    revision_meta: Mapped[RevisionExamSession | None] = relationship(
        back_populates="exam_session", uselist=False
    )


class ExamSessionQuestion(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Immutable snapshot of each question assigned to an exam session."""

    __tablename__ = "exam_session_questions"
    __table_args__ = (
        UniqueConstraint("exam_session_id", "display_order", name="uq_session_q_order"),
        UniqueConstraint("exam_session_id", "question_id", name="uq_session_q_item"),
    )

    exam_session_id: Mapped[UUID] = mapped_column(
        ForeignKey("exam_sessions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    question_id: Mapped[UUID] = mapped_column(
        ForeignKey("questions.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    display_order: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    max_marks: Mapped[Decimal] = mapped_column(
        Numeric(6, 2), nullable=False, default=Decimal("1.00")
    )
    # Immutable snapshot preserves exact exam wording/options even if Question is later revised
    question_snapshot: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)

    exam_session: Mapped[ExamSession] = relationship(back_populates="session_questions")
    question: Mapped[Question] = relationship(back_populates="session_links")
    answer_attempts: Mapped[list[AnswerAttempt]] = relationship(
        back_populates="session_question", cascade="all, delete-orphan"
    )


class ExamAttempt(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Tracks attempt lifecycle for a given exam session."""

    __tablename__ = "exam_attempts"

    exam_session_id: Mapped[UUID] = mapped_column(
        ForeignKey("exam_sessions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    attempt_number: Mapped[int] = mapped_column(SmallInteger, nullable=False, default=1)
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    time_taken_seconds: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    exam_session: Mapped[ExamSession] = relationship(back_populates="attempts")
    answers: Mapped[list[AnswerAttempt]] = relationship(
        back_populates="exam_attempt", cascade="all, delete-orphan"
    )


class AnswerAttempt(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Learner selection, flag status, and server-computed score for one question in an attempt."""

    __tablename__ = "answer_attempts"
    __table_args__ = (
        UniqueConstraint("exam_attempt_id", "session_question_id", name="uq_answer_attempt_q"),
    )

    exam_attempt_id: Mapped[UUID] = mapped_column(
        ForeignKey("exam_attempts.id", ondelete="CASCADE"), nullable=False, index=True
    )
    session_question_id: Mapped[UUID] = mapped_column(
        ForeignKey("exam_session_questions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    selected_option_keys: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    is_answered: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_flagged: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_correct: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    marks_awarded: Mapped[Decimal | None] = mapped_column(Numeric(6, 2), nullable=True)
    time_spent_seconds: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    exam_attempt: Mapped[ExamAttempt] = relationship(back_populates="answers")
    session_question: Mapped[ExamSessionQuestion] = relationship(back_populates="answer_attempts")


class ExamResult(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Finalized platform practice score (explicitly distinct from Microsoft scaled scores)."""

    __tablename__ = "exam_results"

    exam_session_id: Mapped[UUID] = mapped_column(
        ForeignKey("exam_sessions.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    total_questions: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    answered_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    unanswered_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    correct_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    incorrect_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    raw_score: Mapped[Decimal] = mapped_column(
        Numeric(8, 2), nullable=False, default=Decimal("0.00")
    )
    max_score: Mapped[Decimal] = mapped_column(
        Numeric(8, 2), nullable=False, default=Decimal("0.00")
    )
    percentage_score: Mapped[Decimal] = mapped_column(
        Numeric(5, 2), nullable=False, default=Decimal("0.00")
    )
    score_disclaimer: Mapped[str] = mapped_column(
        String(240),
        nullable=False,
        default="CrackLab practice score (raw percentage; not an official Microsoft scaled score).",
    )
    domain_breakdown: Mapped[list[dict[str, Any]]] = mapped_column(
        JSON, nullable=False, default=list
    )
    topic_breakdown: Mapped[list[dict[str, Any]]] = mapped_column(
        JSON, nullable=False, default=list
    )
    weak_areas: Mapped[list[dict[str, Any]]] = mapped_column(JSON, nullable=False, default=list)
    revision_recommendations: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)

    exam_session: Mapped[ExamSession] = relationship(back_populates="result")
