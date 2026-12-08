"""Pydantic v2 schemas for CrackLab's local Ollama AI integration and API contracts."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field, model_validator


class HardwareProfile(BaseModel):
    """Local machine hardware metrics and conservative Qwen sizing recommendations."""

    os: str
    cpu_logical_processors: int
    ram_gb: float | None = None
    disk_free_gb: float
    ollama_installed: bool
    ollama_binary: str | None = None
    recommended_model: str
    alternative_models: list[str] = Field(default_factory=list)
    recommended_num_ctx: int = 4096
    recommended_num_parallel: int = 1
    rationale: str


class RunningModelInfo(BaseModel):
    """Currently loaded model reported by local Ollama /api/ps."""

    name: str
    size_gb: float
    processor: str
    context_length: int | None = None
    runner: str | None = None
    expires_at: str | None = None


class InstalledModelInfo(BaseModel):
    """Installed local Ollama model reported by /api/tags."""

    name: str
    model: str
    size_bytes: int = 0
    size_gb: float = 0.0
    digest: str | None = None
    modified_at: str | None = None
    family: str | None = None
    parameter_size: str | None = None
    quantization_level: str | None = None
    is_configured: bool = False
    is_loaded: bool = False


class AIStatusResponse(BaseModel):
    """Live local Ollama connection, model readiness, and hardware telemetry."""

    provider: str = "ollama"
    base_url: str
    configured_model: str
    num_ctx: int
    num_parallel: int
    think_enabled: bool = False
    auto_download_enabled: bool = False
    reachable: bool
    model_available: bool
    installed_models: list[str] = Field(default_factory=list)
    running_models: list[RunningModelInfo] = Field(default_factory=list)
    last_checked_at: str
    pull_command: str
    install_url: str = "https://ollama.com/download/windows"
    hardware: HardwareProfile
    error: str | None = None


class AIModelsResponse(BaseModel):
    """Detailed listing of locally installed and running Ollama models (never auto-downloads)."""

    provider: str = "ollama"
    base_url: str
    reachable: bool
    configured_model: str
    configured_model_available: bool
    auto_download_enabled: bool = False
    installed_models: list[InstalledModelInfo] = Field(default_factory=list)
    running_models: list[RunningModelInfo] = Field(default_factory=list)
    recommended_model: str
    alternative_models: list[str] = Field(default_factory=list)
    pull_command: str
    last_checked_at: str
    error: str | None = None


class InferenceSmokeResult(BaseModel):
    """Structured JSON schema used to verify real local Ollama structured inference."""

    topic: str = Field(min_length=2)
    summary: str = Field(min_length=10)
    key_difference: str = Field(min_length=10)


class TextGenerationResult(BaseModel):
    """Metadata and output returned by a non-streaming local text generation call."""

    model: str
    response: str
    elapsed_ms: float
    num_ctx: int
    think_enabled: bool = False
    prompt_eval_count: int | None = None
    eval_count: int | None = None
    done_reason: str | None = None


class TechnicalConceptExplanation(BaseModel):
    """Structured explanation of an Azure/cloud technical concept."""

    concept: str = Field(min_length=2)
    certification: str = Field(min_length=2)
    summary: str = Field(min_length=15)
    how_it_works: str = Field(min_length=20)
    architecture_components: list[str] = Field(default_factory=list)
    practical_example: str = Field(min_length=10)
    cli_or_config_example: str = ""
    common_mistakes: list[str] = Field(default_factory=list)
    exam_key_points: list[str] = Field(min_length=1)


class ResourceSummaryResult(BaseModel):
    """Structured summary extracted from user-provided learning text."""

    title: str = Field(min_length=2)
    executive_summary: str = Field(min_length=15)
    key_concepts: list[str] = Field(min_length=1)
    azure_services: list[str] = Field(default_factory=list)
    important_commands: list[str] = Field(default_factory=list)
    exam_takeaways: list[str] = Field(min_length=1)


class MCQOptionDraft(BaseModel):
    """Single answer option for a generated MCQ candidate."""

    option_key: str = Field(min_length=1, max_length=4)
    option_text: str = Field(min_length=2)
    is_correct: bool
    distractor_explanation: str = Field(min_length=5)


class MCQQuestionDraft(BaseModel):
    """Validated MCQ candidate enforcing strict option-key and answer-count invariants."""

    question_type: Literal["single_choice", "multiple_choice", "scenario"] = "single_choice"
    difficulty: Literal["foundation", "intermediate", "advanced", "expert", "brutal"] = "advanced"
    scenario_text: str = ""
    question_text: str = Field(min_length=15)
    required_selections: int = Field(default=1, ge=1, le=4)
    options: list[MCQOptionDraft] = Field(min_length=3, max_length=6)
    explanation: str = Field(min_length=15)
    tags: list[str] = Field(default_factory=list)

    @model_validator(mode="after")
    def validate_answer_key_integrity(self) -> MCQQuestionDraft:
        keys = [opt.option_key.strip().upper() for opt in self.options]
        if len(set(keys)) != len(keys):
            raise ValueError("MCQ options must have unique option_key values.")
        correct_count = sum(1 for opt in self.options if opt.is_correct)
        if self.question_type in ("single_choice", "scenario"):
            if correct_count != 1:
                raise ValueError(
                    f"{self.question_type} questions must have exactly 1 correct option, got {correct_count}."
                )
            if self.required_selections != 1:
                raise ValueError(
                    f"{self.question_type} questions must have required_selections=1, got {self.required_selections}."
                )
        elif correct_count != self.required_selections or correct_count < 2:
            raise ValueError(
                "multiple_choice questions must have at least 2 correct options matching required_selections."
            )
        return self


class MCQGenerationResult(BaseModel):
    """Batch of validated MCQ candidates returned by the local AI service."""

    certification: str = Field(min_length=2)
    topic: str = Field(min_length=2)
    questions: list[MCQQuestionDraft] = Field(min_length=1)


class WrittenQuestionDraft(BaseModel):
    """Validated written technical question candidate."""

    answer_format: Literal[
        "one_word",
        "short_answer",
        "command",
        "definition",
        "scenario_explanation",
        "troubleshooting_steps",
    ] = "short_answer"
    difficulty: Literal["foundation", "intermediate", "advanced", "expert", "brutal"] = "advanced"
    prompt_text: str = Field(min_length=12)
    expected_answer: str = Field(min_length=1)
    accepted_alternatives: list[str] = Field(default_factory=list)
    explanation: str = Field(min_length=10)
    max_marks: float = Field(default=2.0, gt=0.0, le=20.0)


class WrittenQuestionBatchResult(BaseModel):
    """Batch of validated written technical questions."""

    certification: str = Field(min_length=2)
    topic: str = Field(min_length=2)
    questions: list[WrittenQuestionDraft] = Field(min_length=1)


class ShortAnswerEvaluationResult(BaseModel):
    """Structured evaluation of a short technical answer."""

    is_correct: bool
    score: float = Field(ge=0.0)
    max_score: float = Field(gt=0.0)
    feedback: str = Field(min_length=10)
    correct_points: list[str] = Field(default_factory=list)
    missing_points: list[str] = Field(default_factory=list)
    suggested_answer: str = Field(min_length=2)

    @model_validator(mode="after")
    def validate_score_bounds(self) -> ShortAnswerEvaluationResult:
        if self.score > self.max_score:
            raise ValueError(f"score ({self.score}) cannot exceed max_score ({self.max_score}).")
        return self


class AITestRequest(BaseModel):
    """Request payload for POST /api/ai/test."""

    prompt: str | None = Field(default=None, max_length=4000)
    mode: Literal["structured", "text"] = "structured"
    model: str | None = Field(default=None, max_length=120)
    temperature: float | None = Field(default=0.2, ge=0.0, le=2.0)
    max_tokens: int | None = Field(default=512, ge=32, le=4096)


class AITestResponse(BaseModel):
    """Response payload for POST /api/ai/test."""

    status: Literal["ok"] = "ok"
    mode: Literal["structured", "text"]
    model: str
    num_ctx: int
    elapsed_ms: float
    checked_at: str
    text_output: str | None = None
    validated_output: dict[str, Any] | None = None
    prompt_eval_count: int | None = None
    eval_count: int | None = None


AITaskType = Literal[
    "text",
    "json",
    "explain_concept",
    "summarize_resource",
    "generate_mcq",
    "generate_written",
    "evaluate_answer",
]


class AIGenerateRequest(BaseModel):
    """Unified request schema for POST /api/ai/generate."""

    task: AITaskType = "text"
    prompt: str = Field(min_length=1, max_length=12000)
    system_prompt: str | None = Field(default=None, max_length=4000)
    certification: str = Field(default="AZ-104", min_length=2, max_length=32)
    difficulty: Literal["foundation", "intermediate", "advanced", "expert", "brutal"] = "advanced"
    count: int = Field(default=1, ge=1, le=5)
    title: str | None = Field(default=None, max_length=200)
    expected_answer: str | None = Field(default=None, max_length=4000)
    user_answer: str | None = Field(default=None, max_length=4000)
    max_score: float = Field(default=2.0, gt=0.0, le=20.0)
    json_schema: dict[str, Any] | None = None
    model: str | None = Field(default=None, max_length=120)
    temperature: float | None = Field(default=None, ge=0.0, le=2.0)
    max_tokens: int | None = Field(default=None, ge=64, le=8192)
    stream: bool = False

    @model_validator(mode="after")
    def validate_task_requirements(self) -> AIGenerateRequest:
        if self.task == "evaluate_answer":
            if not self.expected_answer or not self.expected_answer.strip():
                raise ValueError("expected_answer is required when task='evaluate_answer'.")
            if not self.user_answer or not self.user_answer.strip():
                raise ValueError("user_answer is required when task='evaluate_answer'.")
        if self.stream and self.task != "text":
            raise ValueError("Streaming responses are only supported when task='text'.")
        return self


class AIGenerateResponse(BaseModel):
    """Unified response schema for non-streaming POST /api/ai/generate calls."""

    status: Literal["ok"] = "ok"
    task: AITaskType
    model: str
    num_ctx: int
    elapsed_ms: float
    generated_at: str
    output_text: str | None = None
    structured_output: dict[str, Any] | None = None
    repair_applied: bool = False
    repair_steps: list[str] = Field(default_factory=list)
    attempts: int = 1
    prompt_eval_count: int | None = None
    eval_count: int | None = None
