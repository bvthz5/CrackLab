"""CrackLab local-first configuration loaded from .env and environment variables."""

from functools import lru_cache
from pathlib import Path
from typing import Annotated, Literal
from urllib.parse import quote_plus, urlparse

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

BACKEND_ROOT = Path(__file__).resolve().parents[2]
REPO_ROOT = BACKEND_ROOT.parent
DATABASE_ROOT = REPO_ROOT / "database"
UPLOADS_DIR = BACKEND_ROOT / "uploads"


class Settings(BaseSettings):
    """Application settings with zero hardcoded credentials."""

    model_config = SettingsConfigDict(
        env_file=(str(REPO_ROOT / ".env"), str(BACKEND_ROOT / ".env")),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_name: str = "CrackLab"
    app_env: Literal["development", "testing", "production"] = "development"
    app_version: str = "1.0.0"
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"] = "INFO"

    # PostgreSQL configuration (default database name: cracklab)
    db_host: str = "localhost"
    db_port: int = 5432
    db_user: str = "postgres"
    db_password: str = ""
    db_name: str = "cracklab"
    db_admin_db: str = "postgres"
    database_url: str | None = None
    auto_init_db: bool | None = None
    auto_seed_catalog: bool = True

    # Local Ollama AI configuration (initial default tuned for 16 GB RAM CPU: qwen3:4b)
    ai_provider: Literal["ollama"] = "ollama"
    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "qwen3:4b"
    ollama_num_ctx: int = Field(default=4096, ge=512, le=32768)
    ollama_num_parallel: int = Field(default=1, ge=1, le=4)
    ollama_think: bool = False
    ai_temperature: float = Field(default=0.3, ge=0.0, le=2.0)
    ai_max_tokens: int = Field(default=4096, ge=256, le=32768)
    ai_timeout_seconds: float = Field(default=180.0, ge=5.0, le=600.0)
    ai_max_retries: int = Field(default=2, ge=0, le=5)

    # Non-repetition duplicate detection threshold (cosine similarity)
    similarity_duplicate_threshold: float = Field(default=0.72, ge=0.3, le=0.99)

    # HTTP / CORS
    api_prefix: str = "/api"
    cors_allowed_origins: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: ["http://localhost:3000", "http://127.0.0.1:3000"]
    )

    @field_validator("cors_allowed_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: str | list[str]) -> list[str]:
        if isinstance(value, str):
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        return value

    @field_validator("ollama_base_url")
    @classmethod
    def enforce_local_ollama_only(cls, value: str) -> str:
        parsed = urlparse(value)
        if parsed.scheme not in ("http", "https") or parsed.hostname not in (
            "localhost",
            "127.0.0.1",
            "::1",
        ):
            raise ValueError(
                "OLLAMA_BASE_URL must point to a local loopback address "
                "(localhost / 127.0.0.1) so Ollama is never exposed as a public service."
            )
        return value.rstrip("/")

    def _build_pg_url(self, database_name: str) -> str:
        user = quote_plus(self.db_user)
        password = quote_plus(self.db_password)
        auth = f"{user}:{password}" if self.db_password else user
        return f"postgresql+psycopg://{auth}@{self.db_host}:{self.db_port}/{database_name}"

    @property
    def effective_database_url(self) -> str:
        if self.database_url:
            return self.database_url
        return self._build_pg_url(self.db_name)

    @property
    def should_auto_init_db(self) -> bool:
        if self.auto_init_db is not None:
            return self.auto_init_db
        return self.app_env == "development"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
