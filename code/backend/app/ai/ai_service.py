"""High-level reusable local AI service built over OllamaClient, ModelManager, and response_validator.

Reusable capabilities:
- generate_text / stream_text
- generate_json (with custom schema or Pydantic model)
- explain_technical_concept
- summarize_learning_resource
- generate_mcq_questions (validated sample generation; never persists malformed questions)
- generate_written_questions (validated sample generation)
- evaluate_short_answer (structured grading)
"""

from __future__ import annotations

from collections.abc import Iterator
from datetime import UTC, datetime
from typing import Any, TypeVar

from pydantic import BaseModel

from app.ai.model_manager import ModelManager
from app.ai.ollama_client import (
    OllamaClient,
    RawJsonGenerationEnvelope,
    StructuredGenerationEnvelope,
)
from app.ai.prompts import (
    CONCEPT_EXPLAINER_SYSTEM_PROMPT,
    GENERAL_TEXT_SYSTEM_PROMPT,
    JSON_GENERATION_SYSTEM_PROMPT,
    MCQ_SYSTEM_PROMPT,
    RESOURCE_SUMMARY_SYSTEM_PROMPT,
    SHORT_ANSWER_EVAL_SYSTEM_PROMPT,
    WRITTEN_GENERATION_SYSTEM_PROMPT,
    build_concept_explanation_prompt,
    build_resource_summary_prompt,
    build_sample_mcq_prompt,
    build_sample_written_prompt,
    build_short_answer_eval_prompt,
)
from app.ai.schemas import (
    AIGenerateRequest,
    AIGenerateResponse,
    AIModelsResponse,
    AIStatusResponse,
    AITestRequest,
    AITestResponse,
    InferenceSmokeResult,
    MCQGenerationResult,
    ResourceSummaryResult,
    ShortAnswerEvaluationResult,
    TechnicalConceptExplanation,
    TextGenerationResult,
    WrittenQuestionBatchResult,
)
from app.core.config import Settings, get_settings

T = TypeVar("T", bound=BaseModel)


def _utc_now_iso() -> str:
    return datetime.now(UTC).isoformat()


class AIService:
    """Facade exposing CrackLab's modular local Ollama AI capabilities."""

    def __init__(
        self,
        *,
        settings: Settings | None = None,
        client: OllamaClient | None = None,
        model_manager: ModelManager | None = None,
    ) -> None:
        self.settings = settings or (client.settings if client else get_settings())
        self.client = client or OllamaClient(self.settings)
        self.model_manager = model_manager or ModelManager(
            client=self.client, settings=self.settings
        )

    # ------------------------------------------------------------------
    # Status & Model Discovery
    # ------------------------------------------------------------------

    def get_status(self, *, model_override: str | None = None) -> AIStatusResponse:
        return self.model_manager.get_status(model_override=model_override)

    def get_models(self) -> AIModelsResponse:
        return self.model_manager.get_models_overview()

    def run_test(self, request: AITestRequest | None = None) -> AITestResponse:
        """Run a real local inference check (structured JSON or plain text)."""
        req = request or AITestRequest()
        checked_at = _utc_now_iso()

        if req.mode == "text":
            prompt = (
                req.prompt.strip()
                if req.prompt and req.prompt.strip()
                else "In two concise sentences, explain the difference between Azure NSG and Azure Firewall."
            )
            res = self.generate_text(
                prompt,
                model=req.model,
                temperature=req.temperature,
                max_tokens=req.max_tokens or 256,
            )
            return AITestResponse(
                status="ok",
                mode="text",
                model=res.model,
                num_ctx=res.num_ctx,
                elapsed_ms=res.elapsed_ms,
                checked_at=checked_at,
                text_output=res.response,
                prompt_eval_count=res.prompt_eval_count,
                eval_count=res.eval_count,
            )

        user_prompt = (
            req.prompt.strip()
            if req.prompt and req.prompt.strip()
            else "Briefly explain the key architectural difference between Azure NSG and Azure Firewall."
        )
        envelope = self.client.generate_structured_with_metadata(
            system_prompt=(
                "You are an Azure architect. Return valid JSON matching the requested schema."
            ),
            user_prompt=user_prompt,
            response_model=InferenceSmokeResult,
            model=req.model,
            temperature=req.temperature if req.temperature is not None else 0.2,
            max_tokens=req.max_tokens or 512,
        )
        return AITestResponse(
            status="ok",
            mode="structured",
            model=envelope.model,
            num_ctx=envelope.num_ctx,
            elapsed_ms=envelope.elapsed_ms,
            checked_at=checked_at,
            validated_output=envelope.data.model_dump(),
            prompt_eval_count=envelope.prompt_eval_count,
            eval_count=envelope.eval_count,
        )

    # ------------------------------------------------------------------
    # Core Reusable AI Generation Functions
    # ------------------------------------------------------------------

    def generate_text(
        self,
        prompt: str,
        *,
        system_prompt: str | None = None,
        model: str | None = None,
        temperature: float | None = None,
        max_tokens: int | None = None,
    ) -> TextGenerationResult:
        """Generate plain text from the local Ollama model."""
        return self.client.chat_text(
            system_prompt=system_prompt or GENERAL_TEXT_SYSTEM_PROMPT,
            user_prompt=prompt,
            model=model,
            temperature=temperature,
            max_tokens=max_tokens,
        )

    def stream_text(
        self,
        prompt: str,
        *,
        system_prompt: str | None = None,
        model: str | None = None,
        temperature: float | None = None,
        max_tokens: int | None = None,
        skip_ready_check: bool = False,
    ) -> Iterator[dict[str, Any]]:
        """Stream live tokens from the local Ollama model."""
        return self.client.stream_chat_text(
            system_prompt=system_prompt or GENERAL_TEXT_SYSTEM_PROMPT,
            user_prompt=prompt,
            model=model,
            temperature=temperature,
            max_tokens=max_tokens,
            skip_ready_check=skip_ready_check,
        )

    def generate_structured_json(
        self,
        prompt: str,
        *,
        response_model: type[T],
        system_prompt: str | None = None,
        model: str | None = None,
        temperature: float | None = None,
        max_tokens: int | None = None,
    ) -> StructuredGenerationEnvelope[T]:
        """Generate and validate JSON strictly matching a Pydantic response model."""
        return self.client.generate_structured_with_metadata(
            system_prompt=system_prompt or JSON_GENERATION_SYSTEM_PROMPT,
            user_prompt=prompt,
            response_model=response_model,
            model=model,
            temperature=temperature,
            max_tokens=max_tokens,
        )

    def generate_json(
        self,
        prompt: str,
        *,
        json_schema: dict[str, Any] | None = None,
        system_prompt: str | None = None,
        model: str | None = None,
        temperature: float | None = None,
        max_tokens: int | None = None,
    ) -> RawJsonGenerationEnvelope:
        """Generate and validate a JSON object (optionally guided by a caller-supplied JSON schema)."""
        return self.client.generate_json_object(
            system_prompt=system_prompt or JSON_GENERATION_SYSTEM_PROMPT,
            user_prompt=prompt,
            json_schema=json_schema,
            model=model,
            temperature=temperature,
            max_tokens=max_tokens,
        )

    def explain_technical_concept(
        self,
        concept: str,
        *,
        certification: str = "AZ-104",
        model: str | None = None,
        temperature: float | None = 0.25,
        max_tokens: int | None = 1200,
    ) -> StructuredGenerationEnvelope[TechnicalConceptExplanation]:
        """Explain an Azure/cloud technical concept in structured exam-focused JSON."""
        return self.generate_structured_json(
            build_concept_explanation_prompt(concept=concept, certification=certification),
            response_model=TechnicalConceptExplanation,
            system_prompt=CONCEPT_EXPLAINER_SYSTEM_PROMPT,
            model=model,
            temperature=temperature,
            max_tokens=max_tokens,
        )

    def summarize_learning_resource(
        self,
        resource_text: str,
        *,
        title: str = "Study Resource",
        certification: str = "AZ-104",
        model: str | None = None,
        temperature: float | None = 0.2,
        max_tokens: int | None = 1024,
    ) -> StructuredGenerationEnvelope[ResourceSummaryResult]:
        """Summarize study material strictly from the provided text into structured JSON."""
        return self.generate_structured_json(
            build_resource_summary_prompt(
                resource_text=resource_text, title=title, certification=certification
            ),
            response_model=ResourceSummaryResult,
            system_prompt=RESOURCE_SUMMARY_SYSTEM_PROMPT,
            model=model,
            temperature=temperature,
            max_tokens=max_tokens,
        )

    def generate_mcq_questions(
        self,
        topic: str,
        *,
        certification: str = "AZ-104",
        difficulty: str = "advanced",
        count: int = 1,
        context_text: str | None = None,
        model: str | None = None,
        temperature: float | None = 0.3,
        max_tokens: int | None = 2048,
    ) -> StructuredGenerationEnvelope[MCQGenerationResult]:
        """Generate validated sample MCQ questions (strictly validated; never saved if malformed)."""
        return self.generate_structured_json(
            build_sample_mcq_prompt(
                topic=topic,
                certification=certification,
                difficulty=difficulty,
                count=count,
                context_text=context_text,
            ),
            response_model=MCQGenerationResult,
            system_prompt=MCQ_SYSTEM_PROMPT,
            model=model,
            temperature=temperature,
            max_tokens=max_tokens,
        )

    def generate_written_questions(
        self,
        topic: str,
        *,
        certification: str = "AZ-104",
        difficulty: str = "advanced",
        count: int = 1,
        context_text: str | None = None,
        model: str | None = None,
        temperature: float | None = 0.3,
        max_tokens: int | None = 1536,
    ) -> StructuredGenerationEnvelope[WrittenQuestionBatchResult]:
        """Generate validated sample written technical questions."""
        return self.generate_structured_json(
            build_sample_written_prompt(
                topic=topic,
                certification=certification,
                difficulty=difficulty,
                count=count,
                context_text=context_text,
            ),
            response_model=WrittenQuestionBatchResult,
            system_prompt=WRITTEN_GENERATION_SYSTEM_PROMPT,
            model=model,
            temperature=temperature,
            max_tokens=max_tokens,
        )

    def evaluate_short_answer(
        self,
        question: str,
        *,
        expected_answer: str,
        user_answer: str,
        max_score: float = 2.0,
        model: str | None = None,
        temperature: float | None = 0.15,
        max_tokens: int | None = 768,
    ) -> StructuredGenerationEnvelope[ShortAnswerEvaluationResult]:
        """Evaluate a short technical answer against a reference answer using structured JSON."""
        return self.generate_structured_json(
            build_short_answer_eval_prompt(
                question=question,
                expected_answer=expected_answer,
                user_answer=user_answer,
                max_score=max_score,
            ),
            response_model=ShortAnswerEvaluationResult,
            system_prompt=SHORT_ANSWER_EVAL_SYSTEM_PROMPT,
            model=model,
            temperature=temperature,
            max_tokens=max_tokens,
        )

    # ------------------------------------------------------------------
    # Unified Dispatcher for POST /api/ai/generate
    # ------------------------------------------------------------------

    def dispatch_generate(self, req: AIGenerateRequest) -> AIGenerateResponse:
        """Dispatch a typed AIGenerateRequest to the matching reusable AI service method."""
        generated_at = _utc_now_iso()

        if req.task == "text":
            res = self.generate_text(
                req.prompt,
                system_prompt=req.system_prompt,
                model=req.model,
                temperature=req.temperature,
                max_tokens=req.max_tokens,
            )
            return AIGenerateResponse(
                status="ok",
                task="text",
                model=res.model,
                num_ctx=res.num_ctx,
                elapsed_ms=res.elapsed_ms,
                generated_at=generated_at,
                output_text=res.response,
                prompt_eval_count=res.prompt_eval_count,
                eval_count=res.eval_count,
            )

        if req.task == "json":
            raw_env = self.generate_json(
                req.prompt,
                json_schema=req.json_schema,
                system_prompt=req.system_prompt,
                model=req.model,
                temperature=req.temperature,
                max_tokens=req.max_tokens,
            )
            return AIGenerateResponse(
                status="ok",
                task="json",
                model=raw_env.model,
                num_ctx=raw_env.num_ctx,
                elapsed_ms=raw_env.elapsed_ms,
                generated_at=generated_at,
                structured_output=raw_env.data,
                repair_applied=raw_env.repair_applied,
                repair_steps=raw_env.repair_steps,
                attempts=raw_env.attempts,
                prompt_eval_count=raw_env.prompt_eval_count,
                eval_count=raw_env.eval_count,
            )

        env: StructuredGenerationEnvelope[Any]
        if req.task == "explain_concept":
            env = self.explain_technical_concept(
                req.prompt,
                certification=req.certification,
                model=req.model,
                temperature=req.temperature if req.temperature is not None else 0.25,
                max_tokens=req.max_tokens or 1200,
            )
        elif req.task == "summarize_resource":
            env = self.summarize_learning_resource(
                req.prompt,
                title=req.title or "Study Resource",
                certification=req.certification,
                model=req.model,
                temperature=req.temperature if req.temperature is not None else 0.2,
                max_tokens=req.max_tokens or 1024,
            )
        elif req.task == "generate_mcq":
            env = self.generate_mcq_questions(
                req.prompt,
                certification=req.certification,
                difficulty=req.difficulty,
                count=req.count,
                model=req.model,
                temperature=req.temperature if req.temperature is not None else 0.3,
                max_tokens=req.max_tokens or 2048,
            )
        elif req.task == "generate_written":
            env = self.generate_written_questions(
                req.prompt,
                certification=req.certification,
                difficulty=req.difficulty,
                count=req.count,
                model=req.model,
                temperature=req.temperature if req.temperature is not None else 0.3,
                max_tokens=req.max_tokens or 1536,
            )
        elif req.task == "evaluate_answer":
            env = self.evaluate_short_answer(
                req.prompt,
                expected_answer=req.expected_answer or "",
                user_answer=req.user_answer or "",
                max_score=req.max_score,
                model=req.model,
                temperature=req.temperature if req.temperature is not None else 0.15,
                max_tokens=req.max_tokens or 768,
            )
        else:
            raise ValueError(f"Unsupported AI task: {req.task}")

        return AIGenerateResponse(
            status="ok",
            task=req.task,
            model=env.model,
            num_ctx=env.num_ctx,
            elapsed_ms=env.elapsed_ms,
            generated_at=generated_at,
            structured_output=env.data.model_dump(),
            repair_applied=env.repair_applied,
            repair_steps=env.repair_steps,
            attempts=env.attempts,
            prompt_eval_count=env.prompt_eval_count,
            eval_count=env.eval_count,
        )
