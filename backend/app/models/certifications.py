"""Certification management models: certifications, exam_domains, exam_topics, exam_subtopics."""

from __future__ import annotations

from datetime import date, datetime
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    SmallInteger,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.exam import ExamSession, ExamTemplate
    from app.models.mcq import Question, QuestionGenerationBatch
    from app.models.performance import RevisionExamSession, TopicPerformance
    from app.models.resources import Note, Resource
    from app.models.written import WrittenQuestion


class Certification(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "certifications"
    __table_args__ = (
        CheckConstraint(
            "level IN ('fundamentals', 'associate', 'expert', 'specialty')",
            name="cert_level_valid",
        ),
    )

    code: Mapped[str] = mapped_column(String(16), unique=True, nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    level: Mapped[str] = mapped_column(String(24), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    official_study_guide_url: Mapped[str] = mapped_column(Text, nullable=False)
    objectives_last_verified_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    retirement_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    successor_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    domains: Mapped[list[ExamDomain]] = relationship(
        back_populates="certification",
        order_by="ExamDomain.sort_order",
    )
    resources: Mapped[list[Resource]] = relationship(back_populates="certification")
    notes: Mapped[list[Note]] = relationship(back_populates="certification")
    questions: Mapped[list[Question]] = relationship(back_populates="certification")
    written_questions: Mapped[list[WrittenQuestion]] = relationship(back_populates="certification")
    exam_templates: Mapped[list[ExamTemplate]] = relationship(back_populates="certification")
    exam_sessions: Mapped[list[ExamSession]] = relationship(back_populates="certification")
    generation_batches: Mapped[list[QuestionGenerationBatch]] = relationship(
        back_populates="certification"
    )
    revision_sessions: Mapped[list[RevisionExamSession]] = relationship(
        back_populates="certification"
    )


class ExamDomain(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "exam_domains"
    __table_args__ = (
        UniqueConstraint("certification_id", "code", name="uq_exam_domains_cert_code"),
        CheckConstraint(
            "weight_min_pct >= 0 AND weight_max_pct >= weight_min_pct AND weight_max_pct <= 100",
            name="exam_domain_weights_valid",
        ),
        Index("ix_exam_domains_cert_order", "certification_id", "sort_order"),
    )

    certification_id: Mapped[UUID] = mapped_column(
        ForeignKey("certifications.id", ondelete="RESTRICT"), nullable=False
    )
    code: Mapped[str] = mapped_column(String(32), nullable=False)
    name: Mapped[str] = mapped_column(String(220), nullable=False)
    weight_min_pct: Mapped[int] = mapped_column(SmallInteger, nullable=False, default=10)
    weight_max_pct: Mapped[int] = mapped_column(SmallInteger, nullable=False, default=20)
    sort_order: Mapped[int] = mapped_column(SmallInteger, nullable=False, default=1)
    source_url: Mapped[str] = mapped_column(Text, nullable=False, default="")
    last_verified_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    certification: Mapped[Certification] = relationship(back_populates="domains")
    topics: Mapped[list[ExamTopic]] = relationship(
        back_populates="domain", order_by="ExamTopic.sort_order"
    )
    resources: Mapped[list[Resource]] = relationship(back_populates="domain")
    notes: Mapped[list[Note]] = relationship(back_populates="domain")
    questions: Mapped[list[Question]] = relationship(back_populates="domain")
    written_questions: Mapped[list[WrittenQuestion]] = relationship(back_populates="domain")


class ExamTopic(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "exam_topics"
    __table_args__ = (
        UniqueConstraint("domain_id", "slug", name="uq_exam_topics_domain_slug"),
        Index("ix_exam_topics_domain_order", "domain_id", "sort_order"),
    )

    domain_id: Mapped[UUID] = mapped_column(
        ForeignKey("exam_domains.id", ondelete="RESTRICT"), nullable=False
    )
    slug: Mapped[str] = mapped_column(String(120), nullable=False)
    name: Mapped[str] = mapped_column(String(240), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    sort_order: Mapped[int] = mapped_column(SmallInteger, nullable=False, default=1)

    domain: Mapped[ExamDomain] = relationship(back_populates="topics")
    subtopics: Mapped[list[ExamSubtopic]] = relationship(
        back_populates="topic", order_by="ExamSubtopic.sort_order"
    )
    notes: Mapped[list[Note]] = relationship(back_populates="topic")
    questions: Mapped[list[Question]] = relationship(back_populates="topic")
    written_questions: Mapped[list[WrittenQuestion]] = relationship(back_populates="topic")
    performance_records: Mapped[list[TopicPerformance]] = relationship(back_populates="topic")


class ExamSubtopic(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "exam_subtopics"
    __table_args__ = (
        UniqueConstraint("topic_id", "slug", name="uq_exam_subtopics_topic_slug"),
        Index("ix_exam_subtopics_topic_order", "topic_id", "sort_order"),
    )

    topic_id: Mapped[UUID] = mapped_column(
        ForeignKey("exam_topics.id", ondelete="RESTRICT"), nullable=False
    )
    slug: Mapped[str] = mapped_column(String(120), nullable=False)
    name: Mapped[str] = mapped_column(String(240), nullable=False)
    objective_summary: Mapped[str] = mapped_column(Text, nullable=False, default="")
    sort_order: Mapped[int] = mapped_column(SmallInteger, nullable=False, default=1)

    topic: Mapped[ExamTopic] = relationship(back_populates="subtopics")
    notes: Mapped[list[Note]] = relationship(back_populates="subtopic")
    questions: Mapped[list[Question]] = relationship(back_populates="subtopic")
