"""Local Ollama AI status, model inventory, safe configuration, testing, and generation routes.

Security & safety guarantees:
- Connects only to loopback Ollama (localhost:11434); never exposes Ollama publicly.
- Never downloads models automatically without user action.
- Never fabricates AI output when Ollama or the configured model is unavailable.
- Never exposes database passwords or secret environment variables.
- Model selection only permits models confirmed installed in local Ollama.
"""

from __future__ import annotations

import json
import re
from collections.abc import Iterator

from fastapi import APIRouter, Body, Depends, Response
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from app.ai.ai_service import AIService
from app.ai.schemas import (
    AIGenerateRequest,
    AIGenerateResponse,
    AIModelsResponse,
    AIStatusResponse,
    AITestRequest,
    AITestResponse,
)
from app.core.config import REPO_ROOT, Settings, get_settings
from app.core.exceptions import AIUnavailableError, AppError

router = APIRouter(prefix="/ai", tags=["Local AI (Ollama)"])


class AIModelSelectRequest(BaseModel):
    model: str = Field(min_length=1, max_length=120)


def _get_ai_service(settings: Settings = Depends(get_settings)) -> AIService:
    return AIService(settings=settings)


def _persist_ollama_model_in_env(model_name: str) -> bool:
    """Safely update only the OLLAMA_MODEL line in root .env without touching secrets."""
    env_path = REPO_ROOT / ".env"
    if not env_path.is_file():
        return False
    original = env_path.read_text(encoding="utf-8")
    pattern = re.compile(r"^OLLAMA_MODEL=.*$", flags=re.MULTILINE)
    if pattern.search(original):
        updated = pattern.sub(f"OLLAMA_MODEL={model_name}", original, count=1)
    else:
        suffix = "" if original.endswith("\n") else "\n"
        updated = f"{original}{suffix}OLLAMA_MODEL={model_name}\n"
    env_path.write_text(updated, encoding="utf-8")
    return True


@router.get("/status", response_model=AIStatusResponse)
def get_ai_status(service: AIService = Depends(_get_ai_service)) -> AIStatusResponse:
    """Return live Ollama connection status, configured model readiness, last check time, and hardware."""
    return service.get_status()


@router.get("/models", response_model=AIModelsResponse)
def get_ai_models(service: AIService = Depends(_get_ai_service)) -> AIModelsResponse:
    """List locally installed and currently running Ollama models (never auto-pulls)."""
    return service.get_models()


@router.get("/config")
def get_safe_runtime_config(settings: Settings = Depends(get_settings)) -> dict[str, object]:
    """Return sanitized non-secret system and local AI settings (zero credentials exposed)."""
    return {
        "app_name": settings.app_name,
        "app_env": settings.app_env,
        "app_version": settings.app_version,
        "log_level": settings.log_level,
        "db_host": settings.db_host,
        "db_port": settings.db_port,
        "db_name": settings.db_name,
        "auto_init_db": settings.should_auto_init_db,
        "auto_seed_catalog": settings.auto_seed_catalog,
        "ai_provider": settings.ai_provider,
        "ollama_base_url": settings.ollama_base_url,
        "ollama_model": settings.ollama_model,
        "ollama_num_ctx": settings.ollama_num_ctx,
        "ollama_num_parallel": settings.ollama_num_parallel,
        "ollama_think": settings.ollama_think,
        "ai_temperature": settings.ai_temperature,
        "ai_max_tokens": settings.ai_max_tokens,
        "ai_timeout_seconds": settings.ai_timeout_seconds,
        "ai_max_retries": settings.ai_max_retries,
        "similarity_duplicate_threshold": settings.similarity_duplicate_threshold,
        "auto_download_enabled": False,
        "cors_allowed_origins": list(settings.cors_allowed_origins),
    }


@router.patch("/model")
def select_installed_model(
    payload: AIModelSelectRequest,
    settings: Settings = Depends(get_settings),
    service: AIService = Depends(_get_ai_service),
) -> dict[str, object]:
    """Switch active Ollama model strictly to a model confirmed installed locally."""
    requested = payload.model.strip()
    overview = service.get_models()
    if not overview.reachable:
        raise AIUnavailableError(
            message=overview.error or f"Ollama is not reachable at {overview.base_url}.",
            code="OLLAMA_NOT_RUNNING",
        )

    matched = next(
        (
            m
            for m in overview.installed_models
            if service.model_manager.matches_model_name(m.name, requested)
        ),
        None,
    )
    if matched is None:
        raise AppError(
            code="MODEL_NOT_INSTALLED",
            message=(
                f"Model '{requested}' is not installed in local Ollama. "
                f"Run `ollama pull {requested}` manually before selecting it."
            ),
            status_code=400,
        )

    settings.ollama_model = matched.name
    persisted = False
    if settings.app_env != "testing":
        persisted = _persist_ollama_model_in_env(matched.name)

    return {
        "status": "updated",
        "selected_model": matched.name,
        "persisted_to_env": persisted,
        "installed_models": [m.name for m in overview.installed_models],
    }


@router.post("/test", response_model=AITestResponse)
def test_ai_connection(
    payload: AITestRequest | None = Body(default=None),
    service: AIService = Depends(_get_ai_service),
) -> AITestResponse:
    """Execute a live inference smoke test against local Ollama (structured JSON or text)."""
    return service.run_test(payload)


@router.post("/test-inference")
def test_local_inference(service: AIService = Depends(_get_ai_service)) -> dict[str, object]:
    """Backward-compatible structured inference smoke-test endpoint."""
    return service.client.run_inference_test()


@router.post("/generate", response_model=AIGenerateResponse)
def generate_ai_response(
    payload: AIGenerateRequest,
    service: AIService = Depends(_get_ai_service),
) -> AIGenerateResponse | Response:
    """Run local Ollama generation (text, streaming text, JSON, explain, summarize, MCQ, written, evaluate)."""
    if payload.stream:
        # Validate Ollama + model readiness BEFORE opening the SSE stream so errors return 503 JSON.
        ready_model = service.model_manager.ensure_model_ready(model_override=payload.model)

        def event_stream() -> Iterator[str]:
            try:
                for chunk in service.stream_text(
                    payload.prompt,
                    system_prompt=payload.system_prompt,
                    model=ready_model,
                    temperature=payload.temperature,
                    max_tokens=payload.max_tokens,
                    skip_ready_check=True,
                ):
                    yield f"data: {json.dumps(chunk)}\n\n"
            except AIUnavailableError as exc:
                err_payload = {"type": "error", "code": exc.code, "message": exc.message}
                yield f"data: {json.dumps(err_payload)}\n\n"

        return StreamingResponse(
            event_stream(),
            media_type="text/event-stream",
            headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
        )

    return service.dispatch_generate(payload)
