"""Low-level local Ollama HTTP client with streaming, structured JSON, timeouts, and concurrency guard.

Strict safety guarantees:
- Connects ONLY to local loopback Ollama (localhost:11434) — never exposed publicly.
- Uses trust_env=False so Windows/IDE HTTP_PROXY settings never intercept local loopback calls.
- NEVER downloads/pulls models automatically without explicit user permission.
- Enforces OLLAMA_NUM_CTX (4096 default) and OLLAMA_NUM_PARALLEL (1 concurrent request default).
- NEVER fabricates or falls back to fake AI responses when Ollama or the model is unavailable.
"""

from __future__ import annotations

import json
import logging
import threading
import time
from collections.abc import Iterator
from dataclasses import dataclass, field
from typing import Any, TypeVar
from urllib.parse import urlparse, urlunparse

import httpx
from pydantic import BaseModel

from app.ai.response_validator import (
    AIValidationError,
    extract_json_text,
    parse_and_validate_json,
    strip_thinking_blocks,
    validate_json_object,
)
from app.ai.schemas import InferenceSmokeResult, TextGenerationResult
from app.core.config import Settings, get_settings
from app.core.exceptions import AIUnavailableError

logger = logging.getLogger("cracklab.ai.ollama")
T = TypeVar("T", bound=BaseModel)

# Backward-compatible export used by existing unit tests
_extract_json_text = extract_json_text

_SEMAPHORE_LOCK = threading.Lock()
_SEMAPHORES: dict[int, threading.BoundedSemaphore] = {}


_GBNF_UNSAFE_SCHEMA_KEYS = frozenset(
    {
        "minLength",
        "maxLength",
        "minItems",
        "maxItems",
        "pattern",
        "format",
        "minimum",
        "maximum",
        "exclusiveMinimum",
        "exclusiveMaximum",
    }
)


def _ollama_safe_json_schema(node: Any) -> Any:
    """Strip GBNF-exploding length/range keywords before sending schema to Ollama's llama.cpp sampler.

    Pydantic still enforces every length, range, and custom validator strictly after decoding.
    """
    if isinstance(node, dict):
        return {
            k: _ollama_safe_json_schema(v)
            for k, v in node.items()
            if k not in _GBNF_UNSAFE_SCHEMA_KEYS
        }
    if isinstance(node, list):
        return [_ollama_safe_json_schema(item) for item in node]
    return node


def _get_generation_semaphore(limit: int) -> threading.BoundedSemaphore:
    with _SEMAPHORE_LOCK:
        if limit not in _SEMAPHORES:
            _SEMAPHORES[limit] = threading.BoundedSemaphore(value=max(1, limit))
        return _SEMAPHORES[limit]


@dataclass(slots=True)
class StructuredGenerationEnvelope[T: BaseModel]:
    """Validated structured output accompanied by retry, repair, and token telemetry."""

    data: T
    model: str
    num_ctx: int
    elapsed_ms: float
    attempts: int
    repair_applied: bool = False
    repair_steps: list[str] = field(default_factory=list)
    prompt_eval_count: int | None = None
    eval_count: int | None = None


@dataclass(slots=True)
class RawJsonGenerationEnvelope:
    """Validated freeform JSON object accompanied by retry, repair, and token telemetry."""

    data: dict[str, Any]
    model: str
    num_ctx: int
    elapsed_ms: float
    attempts: int
    repair_applied: bool = False
    repair_steps: list[str] = field(default_factory=list)
    prompt_eval_count: int | None = None
    eval_count: int | None = None


class OllamaClient:
    """Local Ollama REST client enforcing loopback connectivity, concurrency limits, and strict JSON."""

    def __init__(self, settings: Settings | None = None) -> None:
        self.settings = settings or get_settings()
        self.base_url = self.settings.ollama_base_url.rstrip("/")
        # On Windows, "localhost" attempts IPv6 ::1 first and stalls ~2s before falling back to
        # IPv4 127.0.0.1 where Ollama binds by default. Keep base_url for display, use IPv4 for sockets.
        parsed = urlparse(self.base_url)
        if parsed.hostname == "localhost":
            netloc = f"127.0.0.1:{parsed.port}" if parsed.port else "127.0.0.1"
            self._transport_base_url = urlunparse(parsed._replace(netloc=netloc)).rstrip("/")
        else:
            self._transport_base_url = self.base_url
        self.model = self.settings.ollama_model
        self.num_ctx = self.settings.ollama_num_ctx
        self.num_parallel = self.settings.ollama_num_parallel

    def _build_chat_payload(
        self,
        *,
        model: str,
        system_prompt: str,
        user_prompt: str,
        stream: bool,
        temperature: float | None = None,
        max_tokens: int | None = None,
        response_format: str | dict[str, Any] | None = None,
        include_think: bool = True,
    ) -> dict[str, Any]:
        temp = self.settings.ai_temperature if temperature is None else temperature
        num_predict = self.settings.ai_max_tokens if max_tokens is None else max_tokens
        payload: dict[str, Any] = {
            "model": model,
            "stream": stream,
            "options": {
                "num_ctx": self.num_ctx,
                "temperature": temp,
                "num_predict": num_predict,
            },
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        }
        if response_format is not None:
            payload["format"] = response_format
        if include_think:
            payload["think"] = self.settings.ollama_think
        return payload

    def get_tags(self, *, timeout: float = 5.0) -> dict[str, Any]:
        """Fetch installed local models from Ollama GET /api/tags."""
        with httpx.Client(timeout=timeout, trust_env=False) as client:
            resp = client.get(f"{self._transport_base_url}/api/tags")
            resp.raise_for_status()
            data = resp.json()
            return data if isinstance(data, dict) else {}

    def get_ps(self, *, timeout: float = 5.0) -> dict[str, Any]:
        """Fetch currently loaded models and CPU/GPU allocation from Ollama GET /api/ps."""
        with httpx.Client(timeout=timeout, trust_env=False) as client:
            resp = client.get(f"{self._transport_base_url}/api/ps")
            resp.raise_for_status()
            data = resp.json()
            return data if isinstance(data, dict) else {}

    def check_status(self, *, model_override: str | None = None) -> dict[str, Any]:
        """Verify local Ollama reachability, installed models, and hardware status (no auto-pull)."""
        from app.ai.model_manager import ModelManager

        return (
            ModelManager(client=self, settings=self.settings)
            .get_status(model_override=model_override)
            .model_dump()
        )

    def require_ready(self, *, model_override: str | None = None) -> str:
        """Raise AIUnavailableError if Ollama or the target model is not ready locally."""
        from app.ai.model_manager import ModelManager

        return ModelManager(client=self, settings=self.settings).ensure_model_ready(
            model_override=model_override
        )

    def _post_chat_with_think_fallback(
        self,
        client: httpx.Client,
        payload: dict[str, Any],
    ) -> tuple[dict[str, Any], bool]:
        """POST /api/chat and gracefully omit `think` if a model rejects the flag with HTTP 400."""
        include_think = "think" in payload
        resp = client.post(f"{self._transport_base_url}/api/chat", json=payload)
        if resp.status_code == 400 and include_think and "think" in resp.text.lower():
            payload.pop("think", None)
            include_think = False
            resp = client.post(f"{self._transport_base_url}/api/chat", json=payload)
        resp.raise_for_status()
        body = resp.json()
        return (body if isinstance(body, dict) else {}), include_think

    def chat_text(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        model: str | None = None,
        temperature: float | None = None,
        max_tokens: int | None = None,
    ) -> TextGenerationResult:
        """Run a non-streaming local text generation request against Ollama /api/chat."""
        target_model = self.require_ready(model_override=model)
        started = time.perf_counter()
        semaphore = _get_generation_semaphore(self.num_parallel)

        payload = self._build_chat_payload(
            model=target_model,
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            stream=False,
            temperature=temperature,
            max_tokens=max_tokens,
            response_format=None,
            include_think=True,
        )

        with semaphore:
            try:
                logger.info(
                    "Invoking local Ollama text generation",
                    extra={
                        "extra_fields": {
                            "model": target_model,
                            "num_ctx": self.num_ctx,
                            "think": payload.get("think"),
                        }
                    },
                )
                with httpx.Client(
                    timeout=self.settings.ai_timeout_seconds, trust_env=False
                ) as client:
                    body, _ = self._post_chat_with_think_fallback(client, payload)
            except httpx.TimeoutException as exc:
                logger.error(
                    "Ollama text generation timed out",
                    extra={"extra_fields": {"model": target_model, "error": str(exc)}},
                )
                raise AIUnavailableError(
                    message=(
                        f"Local Ollama model '{target_model}' timed out after "
                        f"{self.settings.ai_timeout_seconds}s. Try a shorter prompt or increase AI_TIMEOUT_SECONDS."
                    ),
                    code="OLLAMA_TIMEOUT",
                ) from exc
            except httpx.HTTPError as exc:
                logger.error(
                    "Ollama HTTP error during text generation",
                    extra={"extra_fields": {"model": target_model, "error": str(exc)}},
                )
                raise AIUnavailableError(
                    message=f"Local Ollama request failed for '{target_model}': {exc}",
                    code="OLLAMA_REQUEST_FAILED",
                ) from exc

        raw_content = str(body.get("message", {}).get("content", ""))
        cleaned_text = strip_thinking_blocks(raw_content)
        if not cleaned_text:
            raise AIUnavailableError(
                message=f"Local Ollama model '{target_model}' returned an empty text response.",
                code="OLLAMA_EMPTY_RESPONSE",
            )

        elapsed_ms = round((time.perf_counter() - started) * 1000, 1)
        return TextGenerationResult(
            model=target_model,
            response=cleaned_text,
            elapsed_ms=elapsed_ms,
            num_ctx=self.num_ctx,
            think_enabled=self.settings.ollama_think,
            prompt_eval_count=body.get("prompt_eval_count"),
            eval_count=body.get("eval_count"),
            done_reason=body.get("done_reason"),
        )

    def stream_chat_text(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        model: str | None = None,
        temperature: float | None = None,
        max_tokens: int | None = None,
        skip_ready_check: bool = False,
    ) -> Iterator[dict[str, Any]]:
        """Stream live text chunks from local Ollama /api/chat (NDJSON -> structured chunk dicts)."""
        target_model = (
            (model or self.model).strip()
            if skip_ready_check
            else self.require_ready(model_override=model)
        )
        started = time.perf_counter()
        semaphore = _get_generation_semaphore(self.num_parallel)

        payload = self._build_chat_payload(
            model=target_model,
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            stream=True,
            temperature=temperature,
            max_tokens=max_tokens,
            response_format=None,
            include_think=True,
        )

        with semaphore:
            try:
                with (
                    httpx.Client(
                        timeout=self.settings.ai_timeout_seconds, trust_env=False
                    ) as client,
                    client.stream(
                        "POST", f"{self._transport_base_url}/api/chat", json=payload
                    ) as response,
                ):
                    if response.status_code == 400 and "think" in payload:
                        err_body = response.read().decode("utf-8", errors="ignore")
                        if "think" in err_body.lower():
                            payload.pop("think", None)
                            with client.stream(
                                "POST", f"{self._transport_base_url}/api/chat", json=payload
                            ) as retry_resp:
                                retry_resp.raise_for_status()
                                yield from self._iter_stream_lines(
                                    retry_resp, target_model, started
                                )
                            return
                    response.raise_for_status()
                    yield from self._iter_stream_lines(response, target_model, started)
            except httpx.TimeoutException as exc:
                logger.error(
                    "Ollama streaming request timed out",
                    extra={"extra_fields": {"model": target_model, "error": str(exc)}},
                )
                raise AIUnavailableError(
                    message=f"Local Ollama stream timed out after {self.settings.ai_timeout_seconds}s.",
                    code="OLLAMA_TIMEOUT",
                ) from exc
            except httpx.HTTPError as exc:
                logger.error(
                    "Ollama HTTP error during streaming",
                    extra={"extra_fields": {"model": target_model, "error": str(exc)}},
                )
                raise AIUnavailableError(
                    message=f"Local Ollama streaming failed for '{target_model}': {exc}",
                    code="OLLAMA_REQUEST_FAILED",
                ) from exc

    def _iter_stream_lines(
        self,
        response: httpx.Response,
        target_model: str,
        started: float,
    ) -> Iterator[dict[str, Any]]:
        for line in response.iter_lines():
            if not line or not line.strip():
                continue
            try:
                chunk = json.loads(line)
            except json.JSONDecodeError:
                continue
            token = str(chunk.get("message", {}).get("content", ""))
            done = bool(chunk.get("done", False))
            if token:
                yield {"type": "token", "content": token, "model": target_model}
            if done:
                yield {
                    "type": "done",
                    "model": target_model,
                    "num_ctx": self.num_ctx,
                    "elapsed_ms": round((time.perf_counter() - started) * 1000, 1),
                    "prompt_eval_count": chunk.get("prompt_eval_count"),
                    "eval_count": chunk.get("eval_count"),
                    "done_reason": chunk.get("done_reason"),
                }

    def generate_structured_with_metadata(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        response_model: type[T],
        model: str | None = None,
        temperature: float | None = None,
        max_tokens: int | None = None,
    ) -> StructuredGenerationEnvelope[T]:
        """Generate structured JSON, run controlled repair + Pydantic validation, and retry on error."""
        target_model = self.require_ready(model_override=model)
        schema = _ollama_safe_json_schema(response_model.model_json_schema())
        last_error: Exception | None = None
        last_validation_details: list[dict[str, Any]] = []
        attempts = self.settings.ai_max_retries + 1
        semaphore = _get_generation_semaphore(self.num_parallel)
        started = time.perf_counter()
        active_prompt = user_prompt

        with semaphore:
            include_think = True
            active_max_tokens = max_tokens
            for attempt in range(1, attempts + 1):
                payload = self._build_chat_payload(
                    model=target_model,
                    system_prompt=system_prompt,
                    user_prompt=active_prompt,
                    stream=False,
                    temperature=temperature,
                    max_tokens=active_max_tokens,
                    response_format=schema,
                    include_think=include_think,
                )
                done_reason: str | None = None
                try:
                    logger.info(
                        "Invoking local Ollama structured generation",
                        extra={
                            "extra_fields": {
                                "model": target_model,
                                "num_ctx": self.num_ctx,
                                "think": payload.get("think"),
                                "schema": response_model.__name__,
                                "attempt": attempt,
                            }
                        },
                    )
                    with httpx.Client(
                        timeout=self.settings.ai_timeout_seconds, trust_env=False
                    ) as client:
                        body, include_think = self._post_chat_with_think_fallback(client, payload)

                    done_reason = body.get("done_reason")
                    content = str(body.get("message", {}).get("content", ""))
                    outcome = parse_and_validate_json(content, response_model)
                    elapsed_ms = round((time.perf_counter() - started) * 1000, 1)
                    return StructuredGenerationEnvelope(
                        data=outcome.data,
                        model=target_model,
                        num_ctx=self.num_ctx,
                        elapsed_ms=elapsed_ms,
                        attempts=attempt,
                        repair_applied=outcome.repair_applied,
                        repair_steps=outcome.repair_steps,
                        prompt_eval_count=body.get("prompt_eval_count"),
                        eval_count=body.get("eval_count"),
                    )
                except httpx.TimeoutException as exc:
                    last_error = exc
                    logger.warning(
                        "Ollama structured generation timed out",
                        extra={"extra_fields": {"attempt": attempt, "error": str(exc)}},
                    )
                except httpx.HTTPError as exc:
                    last_error = exc
                    logger.warning(
                        "Ollama HTTP error during structured generation",
                        extra={"extra_fields": {"attempt": attempt, "error": str(exc)}},
                    )
                except AIValidationError as exc:
                    last_error = exc
                    last_validation_details = exc.validation_errors
                    if done_reason == "length" and active_max_tokens is not None:
                        active_max_tokens = min(
                            self.settings.ai_max_tokens, active_max_tokens + 512
                        )
                    logger.warning(
                        "Ollama returned invalid structured JSON; retrying",
                        extra={
                            "extra_fields": {
                                "attempt": attempt,
                                "schema": response_model.__name__,
                                "done_reason": done_reason,
                                "next_max_tokens": active_max_tokens,
                                "error": exc.message,
                            }
                        },
                    )
                    active_prompt = (
                        f"{user_prompt}\n\nPREVIOUS OUTPUT FAILED STRICT JSON/SCHEMA VALIDATION "
                        f"({exc.message}). Keep each field concise and return ONLY valid, complete "
                        "JSON matching every required field in the schema."
                    )

        code = (
            "OLLAMA_INVALID_JSON"
            if isinstance(last_error, AIValidationError)
            else "OLLAMA_GENERATION_FAILED"
        )
        raise AIUnavailableError(
            message=(
                f"Local Ollama model '{target_model}' failed to produce valid structured output "
                f"for {response_model.__name__} after {attempts} attempt(s). Last error: {last_error}"
            ),
            code=code,
            details=last_validation_details,
        )

    def generate_structured(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        response_model: type[T],
        temperature: float | None = None,
        model: str | None = None,
        max_tokens: int | None = None,
    ) -> T:
        """Backward-compatible wrapper returning the validated Pydantic instance directly."""
        envelope = self.generate_structured_with_metadata(
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            response_model=response_model,
            model=model,
            temperature=temperature,
            max_tokens=max_tokens,
        )
        return envelope.data

    def generate_json_object(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        json_schema: dict[str, Any] | None = None,
        model: str | None = None,
        temperature: float | None = None,
        max_tokens: int | None = None,
    ) -> RawJsonGenerationEnvelope:
        """Generate and validate a freeform JSON object (optionally guided by a JSON schema)."""
        target_model = self.require_ready(model_override=model)
        required_keys: list[str] | None = None
        if isinstance(json_schema, dict) and isinstance(json_schema.get("required"), list):
            required_keys = [str(k) for k in json_schema["required"]]

        response_format: str | dict[str, Any] = json_schema if json_schema else "json"
        attempts = self.settings.ai_max_retries + 1
        semaphore = _get_generation_semaphore(self.num_parallel)
        started = time.perf_counter()
        active_prompt = user_prompt
        last_error: Exception | None = None
        last_details: list[dict[str, Any]] = []

        with semaphore:
            include_think = True
            for attempt in range(1, attempts + 1):
                payload = self._build_chat_payload(
                    model=target_model,
                    system_prompt=system_prompt,
                    user_prompt=active_prompt,
                    stream=False,
                    temperature=temperature,
                    max_tokens=max_tokens,
                    response_format=response_format,
                    include_think=include_think,
                )
                try:
                    with httpx.Client(
                        timeout=self.settings.ai_timeout_seconds, trust_env=False
                    ) as client:
                        body, include_think = self._post_chat_with_think_fallback(client, payload)

                    content = str(body.get("message", {}).get("content", ""))
                    parsed_obj, repair_applied, repair_steps = validate_json_object(
                        content, required_keys=required_keys
                    )
                    return RawJsonGenerationEnvelope(
                        data=parsed_obj,
                        model=target_model,
                        num_ctx=self.num_ctx,
                        elapsed_ms=round((time.perf_counter() - started) * 1000, 1),
                        attempts=attempt,
                        repair_applied=repair_applied,
                        repair_steps=repair_steps,
                        prompt_eval_count=body.get("prompt_eval_count"),
                        eval_count=body.get("eval_count"),
                    )
                except (httpx.TimeoutException, httpx.HTTPError) as exc:
                    last_error = exc
                    logger.warning(
                        "Ollama HTTP/timeout error during JSON generation",
                        extra={"extra_fields": {"attempt": attempt, "error": str(exc)}},
                    )
                except AIValidationError as exc:
                    last_error = exc
                    last_details = exc.validation_errors
                    logger.warning(
                        "Ollama returned invalid JSON object; retrying",
                        extra={"extra_fields": {"attempt": attempt, "error": exc.message}},
                    )
                    active_prompt = (
                        f"{user_prompt}\n\nPREVIOUS OUTPUT WAS INVALID JSON ({exc.message}). "
                        "Return ONLY a single valid JSON object."
                    )

        code = (
            "OLLAMA_INVALID_JSON"
            if isinstance(last_error, AIValidationError)
            else "OLLAMA_GENERATION_FAILED"
        )
        raise AIUnavailableError(
            message=f"Local Ollama model '{target_model}' failed JSON generation after {attempts} attempt(s): {last_error}",
            code=code,
            details=last_details,
        )

    def run_inference_test(self, *, model: str | None = None) -> dict[str, Any]:
        """Run a real structured JSON smoke test against local Ollama (never fakes output)."""
        envelope = self.generate_structured_with_metadata(
            system_prompt=(
                "You are an Azure architect. Return valid JSON comparing Azure NSG and Azure Firewall."
            ),
            user_prompt=(
                "Briefly explain the key architectural difference between Azure NSG and Azure Firewall."
            ),
            response_model=InferenceSmokeResult,
            model=model,
            temperature=0.2,
            max_tokens=512,
        )
        return {
            "status": "ok",
            "model": envelope.model,
            "num_ctx": envelope.num_ctx,
            "elapsed_ms": envelope.elapsed_ms,
            "validated_output": envelope.data.model_dump(),
            "prompt_eval_count": envelope.prompt_eval_count,
            "eval_count": envelope.eval_count,
        }
