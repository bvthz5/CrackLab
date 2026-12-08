"""Health and readiness routes checking PostgreSQL and Ollama status."""

from fastapi import APIRouter, Depends, Response, status

from app.ai.ollama_client import OllamaClient
from app.core.config import Settings, get_settings
from app.db.session import check_database_health

router = APIRouter(prefix="/health", tags=["Health"])


@router.get("", status_code=status.HTTP_200_OK)
def health(settings: Settings = Depends(get_settings)) -> dict[str, str]:
    return {
        "status": "ok",
        "app": settings.app_name,
        "version": settings.app_version,
        "environment": settings.app_env,
    }


@router.get("/ready")
def readiness(
    response: Response,
    settings: Settings = Depends(get_settings),
) -> dict[str, object]:
    pg_ok, pg_error = check_database_health(settings=settings)
    ai_status = OllamaClient(settings=settings).check_status()

    response.status_code = status.HTTP_200_OK if pg_ok else status.HTTP_503_SERVICE_UNAVAILABLE
    return {
        "status": "ready" if pg_ok else "degraded",
        "database": {
            "status": "ok" if pg_ok else "unavailable",
            "name": settings.db_name,
            "error": pg_error,
        },
        "ai": {
            "provider": ai_status["provider"],
            "model": ai_status["configured_model"],
            "num_ctx": ai_status["num_ctx"],
            "num_parallel": ai_status["num_parallel"],
            "reachable": ai_status["reachable"],
            "model_available": ai_status["model_available"],
            "last_checked_at": ai_status["last_checked_at"],
            "error": ai_status["error"],
        },
    }
