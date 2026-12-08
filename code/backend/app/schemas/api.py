"""Pydantic v2 API request and response schemas across all CrackLab modules."""

from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

Difficulty = Literal["foundation", "intermediate", "advanced", "expert", "brutal"]
NoteRevisionStatus = Literal["not_started", "needs_revision", "understood"]
GroundingType = Literal[
    "directly_supported",
    "additional_explanation",
    "inference",
    "needs_verification",
]


# --- Certifications ---
class SubtopicRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    slug: str
    name: str
    objective_summary: str
    sort_order: int


class TopicRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    domain_id: UUID
    slug: str
    name: str
    description: str
    sort_order: int
    subtopics: list[SubtopicRead] = Field(default_factory=list)


class DomainRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    certification_id: UUID
    code: str
    name: str
    weight_min_pct: int
    weight_max_pct: int
    sort_order: int
    source_url: str = ""
    last_verified_at: datetime | None = None
    topics: list[TopicRead] = Field(default_factory=list)


class CertificationRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    code: str
    title: str
    level: str
    description: str
    official_study_guide_url: str
    objectives_last_verified_at: datetime | None = None
    retirement_date: date | None
    successor_notes: str | None
    domains: list[DomainRead] = Field(default_factory=list)


class DomainCreateRequest(BaseModel):
    code: str = Field(min_length=2, max_length=32)
    name: str = Field(min_length=3, max_length=220)
    weight_min_pct: int = Field(default=10, ge=0, le=100)
    weight_max_pct: int = Field(default=20, ge=0, le=100)
    sort_order: int = 1
    source_url: str = ""


class DomainUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=3, max_length=220)
    weight_min_pct: int | None = Field(default=None, ge=0, le=100)
    weight_max_pct: int | None = Field(default=None, ge=0, le=100)
    sort_order: int | None = None
    source_url: str | None = None
    mark_verified: bool = False


class TopicCreateRequest(BaseModel):
    domain_id: UUID
    slug: str = Field(min_length=2, max_length=120)
    name: str = Field(min_length=2, max_length=240)
    description: str = ""
    sort_order: int = 1


class TopicUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=240)
    description: str | None = None
    sort_order: int | None = None


class SubtopicCreateRequest(BaseModel):
    topic_id: UUID
    slug: str = Field(min_length=2, max_length=120)
    name: str = Field(min_length=2, max_length=240)
    objective_summary: str = ""
    sort_order: int = 1


# --- Resources ---
class ResourceTextCreate(BaseModel):
    title: str = Field(min_length=2, max_length=260)
    raw_text: str = Field(min_length=10)
    description: str = ""
    resource_type: Literal["text", "markdown", "exam_template"] = "text"
    certification_id: UUID | None = None
    domain_id: UUID | None = None
    topic_label: str = ""
    source_url: str | None = None
    source_version: str = "1.0"


class ResourceUrlCreate(BaseModel):
    url: str = Field(min_length=8)
    title: str | None = None
    description: str = ""
    certification_id: UUID | None = None
    domain_id: UUID | None = None
    topic_label: str = ""


class ResourceFileRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    original_filename: str
    mime_type: str
    file_size_bytes: int
    file_checksum: str = ""
    page_count: int | None = None
    created_at: datetime


class ResourceSourceRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    source_title: str
    source_locator: str
    source_priority: str
    version_tag: str
    last_checked_at: datetime | None = None


class ResourceJobRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    job_type: str
    status: str
    chunks_created: int
    error_message: str | None = None
    started_at: datetime | None = None
    completed_at: datetime | None = None
    created_at: datetime


class ResourceChunkRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    resource_id: UUID
    chunk_index: int
    page_number: int | None = None
    section_heading: str = ""
    heading_path: str
    content_text: str
    token_estimate: int
    has_code_or_table: bool
    chunk_checksum: str


class ResourceRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    certification_id: UUID | None
    domain_id: UUID | None
    topic_label: str
    title: str
    description: str = ""
    resource_type: str
    source_url: str | None
    source_version: str = "1.0"
    content_checksum: str
    extracted_headings: list[str]
    processing_status: str
    error_message: str | None = None
    retrieved_at: datetime | None
    last_verified_at: datetime | None
    source_updated_at: datetime | None = None
    created_at: datetime
    chunk_count: int = 0
    files: list[ResourceFileRead] = Field(default_factory=list)
    sources: list[ResourceSourceRead] = Field(default_factory=list)
    latest_job: ResourceJobRead | None = None


class ResourceStatusRead(BaseModel):
    resource_id: UUID
    title: str
    processing_status: str
    error_message: str | None = None
    source_version: str
    chunk_count: int
    retrieved_at: datetime | None = None
    last_verified_at: datetime | None = None
    jobs: list[ResourceJobRead] = Field(default_factory=list)


class ResourceBatchUploadResponse(BaseModel):
    uploaded: list[ResourceRead] = Field(default_factory=list)
    duplicates: list[dict[str, str]] = Field(default_factory=list)
    failed: list[dict[str, str]] = Field(default_factory=list)


# --- Notes ---
class NoteSectionPayload(BaseModel):
    section_key: str = Field(min_length=2, max_length=64)
    heading: str = Field(min_length=2, max_length=180)
    content_markdown: str
    is_source_supported: bool = True
    grounding_type: GroundingType = "directly_supported"
    source_notes: str = ""
    missing_info_notes: str = ""
    source_references: list[dict[str, Any]] = Field(default_factory=list)
    sort_order: int = 1


class NoteSectionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    section_key: str
    heading: str
    content_markdown: str
    is_source_supported: bool
    grounding_type: str = "directly_supported"
    source_notes: str
    missing_info_notes: str = ""
    source_references: list[dict[str, Any]] = Field(default_factory=list)
    sort_order: int


class NoteSourceRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    note_section_id: UUID | None = None
    resource_id: UUID | None = None
    chunk_id: UUID | None = None
    source_title: str
    source_locator: str
    page_number: int | None = None
    section_heading: str = ""
    excerpt: str = ""
    support_type: str
    external_url: str | None = None


class NoteCreateRequest(BaseModel):
    certification_id: UUID
    domain_id: UUID | None = None
    topic_id: UUID | None = None
    subtopic_id: UUID | None = None
    title: str = Field(min_length=3, max_length=260)
    summary: str = ""
    sections: list[NoteSectionPayload] = Field(default_factory=list)
    source_references: list[dict[str, Any]] = Field(default_factory=list)


class NoteUpdateRequest(BaseModel):
    title: str | None = None
    summary: str | None = None
    domain_id: UUID | None = None
    topic_id: UUID | None = None
    subtopic_id: UUID | None = None
    is_bookmarked: bool | None = None
    bookmark_note: str | None = None
    revision_status: NoteRevisionStatus | None = None
    sections: list[NoteSectionPayload] | None = None


class NoteGenerateRequest(BaseModel):
    certification_id: UUID
    topic_title: str = Field(min_length=2, max_length=240)
    domain_id: UUID | None = None
    topic_id: UUID | None = None
    subtopic_id: UUID | None = None
    resource_ids: list[UUID] = Field(default_factory=list)
    section_keys: list[str] = Field(default_factory=list)
    allow_duplicate: bool = False


class NoteRegenerateRequest(BaseModel):
    section_keys: list[str] = Field(default_factory=list)
    resource_ids: list[UUID] = Field(default_factory=list)


class NoteBookmarkRequest(BaseModel):
    is_bookmarked: bool | None = None
    bookmark_note: str = ""


class NoteRevisionStatusRequest(BaseModel):
    revision_status: NoteRevisionStatus
    notes_memo: str = ""


class NoteRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    certification_id: UUID
    domain_id: UUID | None
    topic_id: UUID | None
    subtopic_id: UUID | None
    slug: str
    title: str
    summary: str
    is_bookmarked: bool
    bookmark_note: str = ""
    revision_status: str
    revision_count: int = 0
    last_reviewed_at: datetime | None = None
    source_references: list[dict[str, Any]]
    note_sources: list[NoteSourceRead] = Field(default_factory=list)
    generated_by_model: str | None
    sections: list[NoteSectionRead] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


# --- MCQ & Exam Engine ---
class TemplateAnalyzeRequest(BaseModel):
    certification_id: UUID
    resource_id: UUID
    name: str = Field(min_length=3, max_length=180)
    duration_minutes: int = Field(default=60, ge=5, le=240)
    default_question_count: int = Field(default=20, ge=1, le=100)


class ExamTemplateRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    certification_id: UUID
    source_resource_id: UUID | None = None
    name: str
    description: str
    default_question_count: int
    duration_minutes: int
    default_difficulty: str
    allowed_formats: list[str]
    analysis_profile: dict[str, Any]
    created_at: datetime | None = None


class MCQOptionInput(BaseModel):
    option_key: str = Field(min_length=1, max_length=8)
    option_text: str = Field(min_length=1)
    is_correct: bool
    distractor_explanation: str = Field(min_length=8)


class MCQQuestionCreateRequest(BaseModel):
    certification_id: UUID
    domain_id: UUID | None = None
    topic_id: UUID | None = None
    question_type: Literal[
        "single_choice",
        "multiple_choice",
        "scenario",
        "case_study",
        "matching",
        "ordering",
        "build_list",
    ] = "single_choice"
    difficulty: Difficulty = "brutal"
    scenario_text: str | None = None
    question_text: str = Field(min_length=15)
    required_selections: int = Field(default=1, ge=1)
    explanation: str = Field(min_length=20)
    options: list[MCQOptionInput] = Field(min_length=3)
    tags: list[str] = Field(default_factory=list)
    source_title: str = "User Authored"
    source_url_or_path: str = ""


class MCQGenerateRequest(BaseModel):
    certification_id: UUID
    count: int = Field(default=5, ge=1, le=25)
    difficulty: Difficulty = "brutal"
    domain_id: UUID | None = None
    topic_id: UUID | None = None
    template_id: UUID | None = None


class StartExamRequest(BaseModel):
    certification_id: UUID
    question_count: int = Field(default=10, ge=1, le=65)
    duration_minutes: int = Field(default=30, ge=1, le=240)
    difficulty: Difficulty | None = None
    domain_id: UUID | None = None
    topic_id: UUID | None = None
    template_id: UUID | None = None
    exam_mode: Literal["practice", "full_mock", "custom"] = "practice"
    exclude_previously_exposed: bool = True
    auto_generate_if_insufficient: bool = False


class SaveAnswerRequest(BaseModel):
    session_question_id: UUID
    selected_option_keys: list[str] = Field(default_factory=list)
    is_flagged: bool = False
    time_spent_seconds: int = Field(default=0, ge=0)


class SubmitExamRequest(BaseModel):
    timed_out: bool = False


class RevisionExamRequest(BaseModel):
    certification_id: UUID
    revision_mode: Literal["mode_a_original_errors", "mode_b_fresh_on_mistakes"] = (
        "mode_a_original_errors"
    )
    only_unresolved: bool = True
    topic_id: UUID | None = None
    domain_id: UUID | None = None
    min_times_wrong: int = Field(default=1, ge=1)
    question_count: int = Field(default=10, ge=1, le=50)
    duration_minutes: int = Field(default=25, ge=1, le=180)
    question_ids: list[UUID] = Field(default_factory=list)


# --- Written Exam Lab ---
class WrittenQuestionCreateRequest(BaseModel):
    certification_id: UUID
    domain_id: UUID | None = None
    topic_id: UUID | None = None
    answer_format: Literal[
        "one_word",
        "short_answer",
        "command",
        "command_purpose",
        "command_output",
        "definition",
        "comparison",
        "configuration",
        "troubleshooting",
        "scenario_explanation",
    ] = "short_answer"
    grading_mode: Literal["deterministic", "hybrid", "ai_rubric"] = "deterministic"
    difficulty: Difficulty = "expert"
    prompt_text: str = Field(min_length=5)
    expected_answer: str = Field(min_length=1)
    accepted_alternatives: list[str] = Field(default_factory=list)
    command_aliases: list[str] = Field(default_factory=list)
    exact_syntax_required: bool = False
    explanation: str = ""
    max_marks: Decimal = Field(default=Decimal("2.00"), gt=0)
    required_concepts: list[str] = Field(default_factory=list)
    scoring_notes: str = ""


class WrittenGenerateRequest(BaseModel):
    certification_id: UUID
    count: int = Field(default=5, ge=1, le=20)
    difficulty: Difficulty = "expert"
    domain_id: UUID | None = None
    topic_id: UUID | None = None
    answer_formats: list[str] = Field(default_factory=list)


class WrittenSubmitRequest(BaseModel):
    written_question_id: UUID
    user_answer: str
