"""MCQ system models (5 tables): batches, questions, options, tags, sources."""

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
    Integer,
    Numeric,
    SmallInteger,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.certifications import Certification, ExamDomain, ExamSubtopic, ExamTopic
    from app.models.exam import ExamSessionQuestion, ExamTemplate
    from app.models.performance import IncorrectQuestionRecord, QuestionExposureHistory
    from app.models.resources import Resource, ResourceChunk


class QuestionGenerationBatch(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "question_generation_batches"
    __table_args__ = (
        CheckConstraint(
            "status IN ('running', 'completed', 'partial', 'failed')",
            name="batch_status_valid",
        ),
    )

    certification_id: Mapped[UUID] = mapped_column(
        ForeignKey("certifications.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    domain_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("exam_domains.id", ondelete="SET NULL"), nullable=True
    )
    template_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("exam_templates.id", ondelete="SET NULL"), nullable=True
    )
    model_name: Mapped[str] = mapped_column(String(100), nullable=False)
    requested_count: Mapped[int] = mapped_column(Integer, nullable=False, default=5)
    approved_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    rejected_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    duplicate_rejected_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="running")
    qc_summary: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)

    certification: Mapped[Certification] = relationship(back_populates="generation_batches")
    template: Mapped[ExamTemplate | None] = relationship(back_populates="generation_batches")
    questions: Mapped[list[Question]] = relationship(back_populates="generation_batch")


class Question(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "questions"
    __table_args__ = (
        CheckConstraint(
            "question_type IN ('single_choice', 'multiple_choice', 'scenario', "
            "'case_study', 'matching', 'ordering', 'build_list')",
            name="question_type_valid",
        ),
        CheckConstraint(
            "difficulty IN ('foundation', 'intermediate', 'advanced', 'expert', 'brutal')",
            name="question_difficulty_valid",
        ),
        CheckConstraint(
            "validation_status IN ('draft', 'approved', 'rejected', 'needs_review')",
            name="question_validation_status_valid",
        ),
        CheckConstraint("max_marks > 0", name="question_max_marks_positive"),
        Index(
            "ix_questions_cert_domain_status", "certification_id", "domain_id", "validation_status"
        ),
        Index("ix_questions_content_hash", "content_hash"),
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
    subtopic_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("exam_subtopics.id", ondelete="SET NULL"), nullable=True
    )
    generation_batch_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("question_generation_batches.id", ondelete="SET NULL"), nullable=True
    )
    question_type: Mapped[str] = mapped_column(String(32), nullable=False, default="single_choice")
    difficulty: Mapped[str] = mapped_column(String(20), nullable=False, default="brutal")
    validation_status: Mapped[str] = mapped_column(String(24), nullable=False, default="approved")
    scenario_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    question_text: Mapped[str] = mapped_column(Text, nullable=False)
    normalized_text: Mapped[str] = mapped_column(Text, nullable=False)
    content_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    token_fingerprint: Mapped[dict[str, float]] = mapped_column(JSON, nullable=False, default=dict)
    explanation: Mapped[str] = mapped_column(Text, nullable=False)
    required_selections: Mapped[int] = mapped_column(SmallInteger, nullable=False, default=1)
    max_marks: Mapped[Decimal] = mapped_column(
        Numeric(6, 2), nullable=False, default=Decimal("1.00")
    )
    interaction_metadata: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    revision_number: Mapped[int] = mapped_column(SmallInteger, nullable=False, default=1)

    certification: Mapped[Certification] = relationship(back_populates="questions")
    domain: Mapped[ExamDomain | None] = relationship(back_populates="questions")
    topic: Mapped[ExamTopic | None] = relationship(back_populates="questions")
    subtopic: Mapped[ExamSubtopic | None] = relationship(back_populates="questions")
    generation_batch: Mapped[QuestionGenerationBatch | None] = relationship(
        back_populates="questions"
    )
    options: Mapped[list[QuestionOption]] = relationship(
        back_populates="question",
        cascade="all, delete-orphan",
        order_by="QuestionOption.sort_order",
    )
    tags: Mapped[list[QuestionTag]] = relationship(
        back_populates="question", cascade="all, delete-orphan"
    )
    sources: Mapped[list[QuestionSource]] = relationship(
        back_populates="question", cascade="all, delete-orphan"
    )
    session_links: Mapped[list[ExamSessionQuestion]] = relationship(back_populates="question")
    incorrect_records: Mapped[list[IncorrectQuestionRecord]] = relationship(
        back_populates="question"
    )
    exposure_history: Mapped[list[QuestionExposureHistory]] = relationship(
        back_populates="question"
    )


class QuestionOption(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "question_options"
    __table_args__ = (
        UniqueConstraint("question_id", "option_key", name="uq_question_options_q_key"),
        Index("ix_question_options_q_order", "question_id", "sort_order"),
    )

    question_id: Mapped[UUID] = mapped_column(
        ForeignKey("questions.id", ondelete="CASCADE"), nullable=False
    )
    option_key: Mapped[str] = mapped_column(String(8), nullable=False)
    option_text: Mapped[str] = mapped_column(Text, nullable=False)
    is_correct: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    distractor_explanation: Mapped[str] = mapped_column(Text, nullable=False, default="")
    sort_order: Mapped[int] = mapped_column(SmallInteger, nullable=False, default=1)

    question: Mapped[Question] = relationship(back_populates="options")


class QuestionTag(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "question_tags"
    __table_args__ = (UniqueConstraint("question_id", "tag", name="uq_question_tags_q_tag"),)

    question_id: Mapped[UUID] = mapped_column(
        ForeignKey("questions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    tag: Mapped[str] = mapped_column(String(64), nullable=False, index=True)

    question: Mapped[Question] = relationship(back_populates="tags")


class QuestionSource(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Links generated/authored questions directly back to supporting resources & chunks."""

    __tablename__ = "question_sources"

    question_id: Mapped[UUID] = mapped_column(
        ForeignKey("questions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    resource_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("resources.id", ondelete="SET NULL"), nullable=True, index=True
    )
    chunk_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("resource_chunks.id", ondelete="SET NULL"), nullable=True
    )
    source_title: Mapped[str] = mapped_column(String(260), nullable=False)
    source_url_or_path: Mapped[str] = mapped_column(Text, nullable=False, default="")
    source_quote: Mapped[str] = mapped_column(Text, nullable=False, default="")
    is_inferred: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    question: Mapped[Question] = relationship(back_populates="sources")
    resource: Mapped[Resource | None] = relationship(back_populates="question_links")
    chunk: Mapped[ResourceChunk | None] = relationship(back_populates="question_links")
