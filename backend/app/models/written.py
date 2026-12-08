"""Written Exam Lab models (4 tables): questions, rubrics, submissions, evaluations."""

from __future__ import annotations

from decimal import Decimal
from typing import TYPE_CHECKING, Any
from uuid import UUID

from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    ForeignKey,
    Index,
    Numeric,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.certifications import Certification, ExamDomain, ExamTopic


class WrittenQuestion(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "written_questions"
    __table_args__ = (
        CheckConstraint(
            "answer_format IN ('one_word', 'short_answer', 'command', 'command_purpose', "
            "'command_output', 'definition', 'comparison', 'configuration', "
            "'troubleshooting', 'scenario_explanation')",
            name="written_answer_format_valid",
        ),
        CheckConstraint(
            "grading_mode IN ('deterministic', 'hybrid', 'ai_rubric')",
            name="written_grading_mode_valid",
        ),
        CheckConstraint(
            "difficulty IN ('foundation', 'intermediate', 'advanced', 'expert', 'brutal')",
            name="written_difficulty_valid",
        ),
        CheckConstraint("max_marks > 0", name="written_max_marks_positive"),
        Index("ix_written_questions_cert_domain", "certification_id", "domain_id"),
    )

    certification_id: Mapped[UUID] = mapped_column(
        ForeignKey("certifications.id", ondelete="RESTRICT"), nullable=False
    )
    domain_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("exam_domains.id", ondelete="SET NULL"), nullable=True
    )
    topic_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("exam_topics.id", ondelete="SET NULL"), nullable=True
    )
    answer_format: Mapped[str] = mapped_column(String(32), nullable=False, default="short_answer")
    grading_mode: Mapped[str] = mapped_column(String(24), nullable=False, default="deterministic")
    difficulty: Mapped[str] = mapped_column(String(20), nullable=False, default="expert")
    prompt_text: Mapped[str] = mapped_column(Text, nullable=False)
    expected_answer: Mapped[str] = mapped_column(Text, nullable=False)
    accepted_alternatives: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    command_aliases: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    exact_syntax_required: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    explanation: Mapped[str] = mapped_column(Text, nullable=False, default="")
    source_references: Mapped[list[dict[str, Any]]] = mapped_column(
        JSON, nullable=False, default=list
    )
    max_marks: Mapped[Decimal] = mapped_column(
        Numeric(6, 2), nullable=False, default=Decimal("2.00")
    )

    certification: Mapped[Certification] = relationship(back_populates="written_questions")
    domain: Mapped[ExamDomain | None] = relationship(back_populates="written_questions")
    topic: Mapped[ExamTopic | None] = relationship(back_populates="written_questions")
    rubric: Mapped[WrittenAnswerRubric | None] = relationship(
        back_populates="written_question",
        uselist=False,
        cascade="all, delete-orphan",
    )
    submissions: Mapped[list[WrittenSubmission]] = relationship(back_populates="written_question")


class WrittenAnswerRubric(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "written_answer_rubrics"

    written_question_id: Mapped[UUID] = mapped_column(
        ForeignKey("written_questions.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    required_concepts: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    criteria: Mapped[list[dict[str, Any]]] = mapped_column(JSON, nullable=False, default=list)
    scoring_notes: Mapped[str] = mapped_column(Text, nullable=False, default="")

    written_question: Mapped[WrittenQuestion] = relationship(back_populates="rubric")


class WrittenSubmission(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "written_submissions"
    __table_args__ = (
        CheckConstraint(
            "status IN ('submitted', 'evaluated')",
            name="written_sub_status_valid",
        ),
    )

    written_question_id: Mapped[UUID] = mapped_column(
        ForeignKey("written_questions.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    user_answer: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="submitted")

    written_question: Mapped[WrittenQuestion] = relationship(back_populates="submissions")
    evaluation: Mapped[WrittenEvaluation | None] = relationship(
        back_populates="submission",
        uselist=False,
        cascade="all, delete-orphan",
    )


class WrittenEvaluation(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "written_evaluations"
    __table_args__ = (
        CheckConstraint(
            "evaluation_method IN ('deterministic', 'ai_rubric')",
            name="written_eval_method_valid",
        ),
    )

    submission_id: Mapped[UUID] = mapped_column(
        ForeignKey("written_submissions.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    evaluation_method: Mapped[str] = mapped_column(String(24), nullable=False)
    is_correct: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    marks_awarded: Mapped[Decimal] = mapped_column(
        Numeric(6, 2), nullable=False, default=Decimal("0.00")
    )
    max_marks: Mapped[Decimal] = mapped_column(
        Numeric(6, 2), nullable=False, default=Decimal("2.00")
    )
    percentage_score: Mapped[Decimal] = mapped_column(
        Numeric(5, 2), nullable=False, default=Decimal("0.00")
    )
    matched_rule: Mapped[str] = mapped_column(String(120), nullable=False, default="")
    explanation: Mapped[str] = mapped_column(Text, nullable=False, default="")
    missing_points: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    incorrect_statements: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    improvement_suggestions: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    rubric_breakdown: Mapped[list[dict[str, Any]]] = mapped_column(
        JSON, nullable=False, default=list
    )

    submission: Mapped[WrittenSubmission] = relationship(back_populates="evaluation")
