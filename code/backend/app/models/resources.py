"""Learning resources and structured Notes models (10 tables)."""

from __future__ import annotations

from datetime import datetime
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
    SmallInteger,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.certifications import Certification, ExamDomain, ExamSubtopic, ExamTopic
    from app.models.mcq import QuestionSource


class Resource(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Master registry of user-uploaded files, exam templates, and curated documentation URLs."""

    __tablename__ = "resources"
    __table_args__ = (
        CheckConstraint(
            "resource_type IN ('pdf', 'docx', 'text', 'markdown', 'url', 'exam_template', 'microsoft_learn')",
            name="resource_type_valid",
        ),
        CheckConstraint(
            "processing_status IN ('pending', 'processing', 'completed', 'failed')",
            name="resource_status_valid",
        ),
        Index("ix_resources_cert_domain", "certification_id", "domain_id"),
        Index("ix_resources_checksum", "content_checksum"),
    )

    certification_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("certifications.id", ondelete="SET NULL"), nullable=True
    )
    domain_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("exam_domains.id", ondelete="SET NULL"), nullable=True
    )
    topic_label: Mapped[str] = mapped_column(String(200), nullable=False, default="")
    title: Mapped[str] = mapped_column(String(260), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    resource_type: Mapped[str] = mapped_column(String(32), nullable=False)
    source_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    source_version: Mapped[str] = mapped_column(String(64), nullable=False, default="1.0")
    content_checksum: Mapped[str] = mapped_column(String(64), nullable=False, unique=True)
    raw_text: Mapped[str] = mapped_column(Text, nullable=False, default="")
    extracted_headings: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    processing_status: Mapped[str] = mapped_column(String(24), nullable=False, default="pending")
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    retrieved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    last_verified_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    source_updated_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    certification: Mapped[Certification | None] = relationship(back_populates="resources")
    domain: Mapped[ExamDomain | None] = relationship(back_populates="resources")
    files: Mapped[list[ResourceFile]] = relationship(
        back_populates="resource", cascade="all, delete-orphan"
    )
    sources: Mapped[list[ResourceSource]] = relationship(
        back_populates="resource", cascade="all, delete-orphan"
    )
    processing_jobs: Mapped[list[ResourceProcessingJob]] = relationship(
        back_populates="resource",
        cascade="all, delete-orphan",
        order_by="ResourceProcessingJob.created_at.desc()",
    )
    chunks: Mapped[list[ResourceChunk]] = relationship(
        back_populates="resource",
        cascade="all, delete-orphan",
        order_by="ResourceChunk.chunk_index",
    )
    note_links: Mapped[list[NoteSource]] = relationship(back_populates="resource")
    question_links: Mapped[list[QuestionSource]] = relationship(back_populates="resource")


class ResourceFile(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "resource_files"
    __table_args__ = (Index("ix_resource_files_checksum", "file_checksum"),)

    resource_id: Mapped[UUID] = mapped_column(
        ForeignKey("resources.id", ondelete="CASCADE"), nullable=False, index=True
    )
    original_filename: Mapped[str] = mapped_column(String(260), nullable=False)
    stored_path: Mapped[str] = mapped_column(Text, nullable=False)
    mime_type: Mapped[str] = mapped_column(String(120), nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    file_checksum: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    page_count: Mapped[int | None] = mapped_column(Integer, nullable=True)

    resource: Mapped[Resource] = relationship(back_populates="files")


class ResourceSource(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Controlled source registry metadata and trust priority."""

    __tablename__ = "resource_sources"
    __table_args__ = (
        CheckConstraint(
            "source_priority IN ('user_provided', 'microsoft_learn', 'official_skills_outline', 'azure_docs')",
            name="resource_source_priority_valid",
        ),
    )

    resource_id: Mapped[UUID] = mapped_column(
        ForeignKey("resources.id", ondelete="CASCADE"), nullable=False, index=True
    )
    source_title: Mapped[str] = mapped_column(String(260), nullable=False)
    source_locator: Mapped[str] = mapped_column(Text, nullable=False)
    source_priority: Mapped[str] = mapped_column(
        String(32), nullable=False, default="user_provided"
    )
    version_tag: Mapped[str] = mapped_column(String(64), nullable=False, default="1.0")
    last_checked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    resource: Mapped[Resource] = relationship(back_populates="sources")


class ResourceProcessingJob(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "resource_processing_jobs"
    __table_args__ = (
        CheckConstraint(
            "status IN ('queued', 'running', 'completed', 'failed')",
            name="job_status_valid",
        ),
    )

    resource_id: Mapped[UUID] = mapped_column(
        ForeignKey("resources.id", ondelete="CASCADE"), nullable=False, index=True
    )
    job_type: Mapped[str] = mapped_column(String(40), nullable=False, default="ingest")
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="queued")
    chunks_created: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    resource: Mapped[Resource] = relationship(back_populates="processing_jobs")


class ResourceChunk(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "resource_chunks"
    __table_args__ = (
        UniqueConstraint("resource_id", "chunk_index", name="uq_resource_chunks_idx"),
        Index("ix_resource_chunks_resource_idx", "resource_id", "chunk_index"),
    )

    resource_id: Mapped[UUID] = mapped_column(
        ForeignKey("resources.id", ondelete="CASCADE"), nullable=False
    )
    chunk_index: Mapped[int] = mapped_column(Integer, nullable=False)
    page_number: Mapped[int | None] = mapped_column(Integer, nullable=True)
    section_heading: Mapped[str] = mapped_column(String(260), nullable=False, default="")
    heading_path: Mapped[str] = mapped_column(String(400), nullable=False, default="")
    content_text: Mapped[str] = mapped_column(Text, nullable=False)
    token_estimate: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    has_code_or_table: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    chunk_checksum: Mapped[str] = mapped_column(String(64), nullable=False)

    resource: Mapped[Resource] = relationship(back_populates="chunks")
    note_links: Mapped[list[NoteSource]] = relationship(back_populates="chunk")
    question_links: Mapped[list[QuestionSource]] = relationship(back_populates="chunk")


class Note(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "notes"
    __table_args__ = (
        CheckConstraint(
            "revision_status IN ('not_started', 'needs_revision', 'understood')",
            name="note_revision_status_valid",
        ),
        Index("ix_notes_cert_domain_topic", "certification_id", "domain_id", "topic_id"),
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
    slug: Mapped[str] = mapped_column(String(160), unique=True, nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(260), nullable=False)
    summary: Mapped[str] = mapped_column(Text, nullable=False, default="")
    is_bookmarked: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    revision_status: Mapped[str] = mapped_column(
        String(24), nullable=False, default="needs_revision"
    )
    source_references: Mapped[list[dict[str, Any]]] = mapped_column(
        JSON, nullable=False, default=list
    )
    generated_by_model: Mapped[str | None] = mapped_column(String(100), nullable=True)

    certification: Mapped[Certification] = relationship(back_populates="notes")
    domain: Mapped[ExamDomain | None] = relationship(back_populates="notes")
    topic: Mapped[ExamTopic | None] = relationship(back_populates="notes")
    subtopic: Mapped[ExamSubtopic | None] = relationship(back_populates="notes")
    sections: Mapped[list[NoteSection]] = relationship(
        back_populates="note",
        cascade="all, delete-orphan",
        order_by="NoteSection.sort_order",
    )
    note_sources: Mapped[list[NoteSource]] = relationship(
        back_populates="note",
        cascade="all, delete-orphan",
        order_by="NoteSource.created_at",
    )
    bookmark_record: Mapped[NoteBookmark | None] = relationship(
        back_populates="note",
        cascade="all, delete-orphan",
        uselist=False,
    )
    revision_record: Mapped[NoteRevisionRecord | None] = relationship(
        back_populates="note",
        cascade="all, delete-orphan",
        uselist=False,
    )


class NoteSection(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Structured section of a Note with explicit grounding classification and source citations."""

    __tablename__ = "note_sections"
    __table_args__ = (
        UniqueConstraint("note_id", "section_key", name="uq_note_sections_note_key"),
        CheckConstraint(
            "grounding_type IN ('directly_supported', 'additional_explanation', 'inference', 'needs_verification')",
            name="note_section_grounding_valid",
        ),
        Index("ix_note_sections_note_order", "note_id", "sort_order"),
    )

    note_id: Mapped[UUID] = mapped_column(
        ForeignKey("notes.id", ondelete="CASCADE"), nullable=False
    )
    section_key: Mapped[str] = mapped_column(String(64), nullable=False)
    heading: Mapped[str] = mapped_column(String(180), nullable=False)
    content_markdown: Mapped[str] = mapped_column(Text, nullable=False)
    is_source_supported: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    grounding_type: Mapped[str] = mapped_column(
        String(32), nullable=False, default="directly_supported"
    )
    source_notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    missing_info_notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    source_references: Mapped[list[dict[str, Any]]] = mapped_column(
        JSON, nullable=False, default=list
    )
    sort_order: Mapped[int] = mapped_column(SmallInteger, nullable=False, default=1)

    note: Mapped[Note] = relationship(back_populates="sections")
    sources: Mapped[list[NoteSource]] = relationship(back_populates="note_section")


class NoteSource(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Normalized provenance link attaching source files/URLs, pages, headings, and excerpts to notes."""

    __tablename__ = "note_sources"
    __table_args__ = (
        CheckConstraint(
            "support_type IN ('directly_supported', 'additional_explanation', 'inference', 'needs_verification', 'external_official_doc')",
            name="note_source_support_type_valid",
        ),
        Index("ix_note_sources_note_id", "note_id"),
        Index("ix_note_sources_resource_id", "resource_id"),
    )

    note_id: Mapped[UUID] = mapped_column(
        ForeignKey("notes.id", ondelete="CASCADE"), nullable=False
    )
    note_section_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("note_sections.id", ondelete="SET NULL"), nullable=True
    )
    resource_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("resources.id", ondelete="SET NULL"), nullable=True
    )
    chunk_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("resource_chunks.id", ondelete="SET NULL"), nullable=True
    )
    source_title: Mapped[str] = mapped_column(String(260), nullable=False)
    source_locator: Mapped[str] = mapped_column(Text, nullable=False)
    page_number: Mapped[int | None] = mapped_column(Integer, nullable=True)
    section_heading: Mapped[str] = mapped_column(String(260), nullable=False, default="")
    excerpt: Mapped[str] = mapped_column(Text, nullable=False, default="")
    support_type: Mapped[str] = mapped_column(
        String(32), nullable=False, default="directly_supported"
    )
    external_url: Mapped[str | None] = mapped_column(Text, nullable=True)

    note: Mapped[Note] = relationship(back_populates="note_sources")
    note_section: Mapped[NoteSection | None] = relationship(back_populates="sources")
    resource: Mapped[Resource | None] = relationship(back_populates="note_links")
    chunk: Mapped[ResourceChunk | None] = relationship(back_populates="note_links")


class NoteBookmark(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Explicit bookmark record with timestamp and optional personal study memo."""

    __tablename__ = "note_bookmarks"
    __table_args__ = (UniqueConstraint("note_id", name="uq_note_bookmarks_note_id"),)

    note_id: Mapped[UUID] = mapped_column(
        ForeignKey("notes.id", ondelete="CASCADE"), nullable=False, index=True
    )
    bookmark_note: Mapped[str] = mapped_column(Text, nullable=False, default="")
    bookmarked_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    note: Mapped[Note] = relationship(back_populates="bookmark_record")


class NoteRevisionRecord(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Explicit revision status and review history tracking for each study note."""

    __tablename__ = "note_revision_status"
    __table_args__ = (
        UniqueConstraint("note_id", name="uq_note_revision_status_note_id"),
        CheckConstraint(
            "status IN ('not_started', 'needs_revision', 'understood')",
            name="note_revision_record_status_valid",
        ),
    )

    note_id: Mapped[UUID] = mapped_column(
        ForeignKey("notes.id", ondelete="CASCADE"), nullable=False, index=True
    )
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="needs_revision")
    revision_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    last_reviewed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    notes_memo: Mapped[str] = mapped_column(Text, nullable=False, default="")

    note: Mapped[Note] = relationship(back_populates="revision_record")
