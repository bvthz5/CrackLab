"""Local Ollama AI status, model inventory, testing, and generation routes.

Security & safety guarantees:
- Connects only to loopback Ollama (localhost:11434); never exposes Ollama publicly.
- Never downloads models automatically without user action.
- Never fabricates AI output when Ollama or the configured model is unavailable.
"""

from __future__ import annotations

import json
from collections.abc import Iterator

from fastapi import APIRouter, Body, Depends, Response
from fastapi.responses import StreamingResponse

from app.ai.ai_service import AIService
from app.ai.schemas import (
    AIGenerateRequest,
    AIGenerateResponse,
    AIModelsResponse,
    AIStatusResponse,
    AITestRequest,
    AITestResponse,
)
from app.core.config import Settings, get_settings
from app.core.exceptions import AIUnavailableError

router = APIRouter(prefix="/ai", tags=["Local AI (Ollama)"])


def _get_ai_service(settings: Settings = Depends(get_settings)) -> AIService:
    return AIService(settings=settings)


@router.get("/status", response_model=AIStatusResponse)
def get_ai_status(service: AIService = Depends(_get_ai_service)) -> AIStatusResponse:
    """Return live Ollama connection status, configured model readiness, last check time, and hardware."""
    return service.get_status()


@router.get("/models", response_model=AIModelsResponse)
def get_ai_models(service: AIService = Depends(_get_ai_service)) -> AIModelsResponse:
    """List locally installed and currently running Ollama models (never auto-pulls)."""
    return service.get_models()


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
