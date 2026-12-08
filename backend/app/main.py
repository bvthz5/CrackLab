"""CrackLab FastAPI modular monolith entrypoint with automatic PostgreSQL & Ollama startup checks."""

import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.ai.ollama_client import OllamaClient
from app.api.routes import (
    ai,
    certifications,
    dashboard,
    health,
    mcq,
    notes,
    resources,
    revision,
    search,
    written_exam,
)
from app.core.config import Settings, get_settings
from app.core.exceptions import register_exception_handlers
from app.core.logging import configure_logging
from app.db.init_db import initialize_database

logger = logging.getLogger("cracklab.startup")


def create_app(settings: Settings | None = None) -> FastAPI:
    cfg = settings or get_settings()
    configure_logging(cfg.log_level)

    @asynccontextmanager
    async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
        logger.info(
            "Starting CrackLab backend",
            extra={
                "extra_fields": {
                    "environment": cfg.app_env,
                    "db_name": cfg.db_name,
                    "ollama_model": cfg.ollama_model,
                    "ollama_num_ctx": cfg.ollama_num_ctx,
                    "ollama_num_parallel": cfg.ollama_num_parallel,
                    "auto_init_db": cfg.should_auto_init_db,
                }
            },
        )
        if cfg.should_auto_init_db:
            summary = initialize_database(cfg)
            logger.info("PostgreSQL database initialized", extra={"extra_fields": summary})

        # Verify local Ollama availability at AI module startup (non-blocking, no auto-download)
        if cfg.app_env != "testing":
            ai_status = OllamaClient(cfg).check_status()
            if ai_status["reachable"] and ai_status["model_available"]:
                logger.info(
                    "Local Ollama AI ready",
                    extra={
                        "extra_fields": {
                            "model": ai_status["configured_model"],
                            "num_ctx": ai_status["num_ctx"],
                        }
                    },
                )
            else:
                logger.warning(
                    "Local Ollama AI not ready (will not auto-download models)",
                    extra={"extra_fields": {"error": ai_status["error"]}},
                )
        yield
        logger.info("Shutting down CrackLab backend")

    application = FastAPI(
        title=f"{cfg.app_name} API",
        version=cfg.app_version,
        docs_url=f"{cfg.api_prefix}/docs",
        openapi_url=f"{cfg.api_prefix}/openapi.json",
        lifespan=lifespan,
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_allowed_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["*"],
    )

    register_exception_handlers(application)

    api_router = APIRouter(prefix=cfg.api_prefix)
    api_router.include_router(health.router)
    api_router.include_router(ai.router)
    api_router.include_router(dashboard.router)
    api_router.include_router(certifications.router)
    api_router.include_router(resources.router)
    api_router.include_router(notes.router)
    api_router.include_router(mcq.router)
    api_router.include_router(revision.router)
    api_router.include_router(written_exam.router)
    api_router.include_router(search.router)

    application.include_router(api_router)
    if settings is not None:
        application.dependency_overrides[get_settings] = lambda: cfg
    return application


app = create_app()
