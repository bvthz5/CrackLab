"""Performance, incorrect question tracking, exposure history, and revision exam models (4 tables)."""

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
    String,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.certifications import Certification, ExamTopic
    from app.models.exam import ExamSession
    from app.models.mcq import Question


class TopicPerformance(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "topic_performance"
    __table_args__ = (UniqueConstraint("topic_id", name="uq_topic_performance_topic"),)

    topic_id: Mapped[UUID] = mapped_column(
        ForeignKey("exam_topics.id", ondelete="CASCADE"), nullable=False
    )
    total_attempts: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    correct_attempts: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    accuracy_pct: Mapped[Decimal] = mapped_column(
        Numeric(5, 2), nullable=False, default=Decimal("0.00")
    )
    last_practiced_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    topic: Mapped[ExamTopic] = relationship(back_populates="performance_records")


class IncorrectQuestionRecord(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Persistent Error Review record; NEVER deleted when later answered correctly."""

    __tablename__ = "incorrect_question_records"
    __table_args__ = (
        UniqueConstraint("question_id", name="uq_incorrect_record_question"),
        Index("ix_incorrect_records_resolved_wrong", "is_resolved", "times_wrong"),
    )

    question_id: Mapped[UUID] = mapped_column(
        ForeignKey("questions.id", ondelete="RESTRICT"), nullable=False
    )
    certification_id: Mapped[UUID] = mapped_column(
        ForeignKey("certifications.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    topic_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("exam_topics.id", ondelete="SET NULL"), nullable=True, index=True
    )
    last_selected_keys: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    correct_option_keys: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    times_wrong: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    times_retried_correctly: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    is_resolved: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    first_wrong_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    last_wrong_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    question: Mapped[Question] = relationship(back_populates="incorrect_records")


class QuestionExposureHistory(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Tracks every exam session where a question was exposed to prevent unwanted repetition."""

    __tablename__ = "question_exposure_history"
    __table_args__ = (
        UniqueConstraint("question_id", "exam_session_id", name="uq_exposure_q_session"),
        Index("ix_exposure_question_time", "question_id", "exposed_at"),
    )

    question_id: Mapped[UUID] = mapped_column(
        ForeignKey("questions.id", ondelete="RESTRICT"), nullable=False
    )
    exam_session_id: Mapped[UUID] = mapped_column(
        ForeignKey("exam_sessions.id", ondelete="CASCADE"), nullable=False
    )
    exposed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    was_correct: Mapped[bool | None] = mapped_column(Boolean, nullable=True)

    question: Mapped[Question] = relationship(back_populates="exposure_history")
    exam_session: Mapped[ExamSession] = relationship(back_populates="exposures")


class RevisionExamSession(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Metadata linking a personalized revision exam (Mode A original vs Mode B fresh AI)."""

    __tablename__ = "revision_exam_sessions"
    __table_args__ = (
        CheckConstraint(
            "revision_mode IN ('mode_a_original_errors', 'mode_b_fresh_on_mistakes')",
            name="revision_mode_valid",
        ),
    )

    exam_session_id: Mapped[UUID] = mapped_column(
        ForeignKey("exam_sessions.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    certification_id: Mapped[UUID] = mapped_column(
        ForeignKey("certifications.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    revision_mode: Mapped[str] = mapped_column(String(32), nullable=False)
    selection_criteria: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    source_incorrect_question_ids: Mapped[list[str]] = mapped_column(
        JSON, nullable=False, default=list
    )
    previous_accuracy_pct: Mapped[Decimal | None] = mapped_column(Numeric(5, 2), nullable=True)

    exam_session: Mapped[ExamSession] = relationship(back_populates="revision_meta")
    certification: Mapped[Certification] = relationship(back_populates="revision_sessions")
