"""Automatic PostgreSQL 'cracklab' database creation, Alembic migrations, and schema verification."""

from __future__ import annotations

import logging
import re
import sys
from typing import TypedDict

from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.engine import make_url
from sqlalchemy.exc import OperationalError, ProgrammingError
from sqlalchemy.orm import Session

from app.core.config import BACKEND_ROOT, DATABASE_ROOT, REPO_ROOT, Settings, get_settings
from app.db.driver import prepare_postgres_driver

logger = logging.getLogger("cracklab.db.init")

VALID_PG_IDENTIFIER_RE = re.compile(r"^[A-Za-z_][A-Za-z0-9_]{0,62}$")

REQUIRED_TABLES: frozenset[str] = frozenset(
    {
        # Certification management
        "certifications",
        "exam_domains",
        "exam_topics",
        "exam_subtopics",
        # Learning resources & notes
        "resources",
        "resource_files",
        "resource_sources",
        "resource_processing_jobs",
        "resource_chunks",
        "notes",
        "note_sections",
        "note_sources",
        "note_bookmarks",
        "note_revision_status",
        # MCQ system
        "questions",
        "question_options",
        "question_tags",
        "question_sources",
        "question_generation_batches",
        # Written examination
        "written_questions",
        "written_answer_rubrics",
        "written_submissions",
        "written_evaluations",
        # Exam engine
        "exam_templates",
        "exam_sessions",
        "exam_session_questions",
        "exam_attempts",
        "answer_attempts",
        "exam_results",
        # Performance & revision
        "topic_performance",
        "incorrect_question_records",
        "question_exposure_history",
        "revision_exam_sessions",
    }
)


class DatabaseInitializationError(RuntimeError):
    """Raised when PostgreSQL bootstrap, migration, or schema verification fails."""


def _validate_db_name(db_name: str) -> str:
    if not VALID_PG_IDENTIFIER_RE.match(db_name):
        raise DatabaseInitializationError(
            f"Invalid PostgreSQL database identifier {db_name!r}. "
            "Must match ^[A-Za-z_][A-Za-z0-9_]{{0,62}}$."
        )
    return db_name


def quote_pg_identifier(identifier: str) -> str:
    validated = _validate_db_name(identifier)
    return '"' + validated.replace('"', '""') + '"'


def ensure_database_exists(settings: Settings) -> bool:
    """Check PostgreSQL maintenance DB and create 'cracklab' if missing (never drops existing DB)."""
    prepare_postgres_driver()
    target_url = make_url(settings.effective_database_url)
    if not target_url.drivername.startswith("postgresql"):
        return False

    db_name = _validate_db_name(target_url.database or settings.db_name)
    admin_url = target_url.set(database=settings.db_admin_db)

    admin_engine = create_engine(admin_url, isolation_level="AUTOCOMMIT", pool_pre_ping=True)
    try:
        with admin_engine.connect() as conn:
            exists = conn.execute(
                text("SELECT 1 FROM pg_database WHERE datname = :db_name"),
                {"db_name": db_name},
            ).scalar()
            if exists:
                logger.info(
                    "PostgreSQL database already exists",
                    extra={"extra_fields": {"database": db_name}},
                )
                return False

            quoted = quote_pg_identifier(db_name)
            try:
                conn.execute(text(f"CREATE DATABASE {quoted} ENCODING 'UTF8'"))
                logger.info(
                    "Created PostgreSQL application database",
                    extra={"extra_fields": {"database": db_name}},
                )
                return True
            except ProgrammingError as exc:
                orig = getattr(exc, "orig", None)
                sqlstate = getattr(orig, "sqlstate", None) or getattr(orig, "pgcode", None)
                if sqlstate == "42P04" or "already exists" in str(exc).lower():
                    return False
                raise DatabaseInitializationError(
                    f"Failed to create database '{db_name}': {exc}"
                ) from exc
    except OperationalError as exc:
        raise DatabaseInitializationError(
            f"Unable to connect to PostgreSQL at {target_url.host}:{target_url.port} "
            f"as user '{target_url.username}'. Ensure PostgreSQL is running and "
            f"DB_PASSWORD in .env is configured. Error: {exc}"
        ) from exc
    finally:
        admin_engine.dispose()


def run_alembic_migrations(settings: Settings) -> None:
    """Apply all pending Alembic migrations from database/migrations/ to head."""
    prepare_postgres_driver()
    alembic_ini = BACKEND_ROOT / "alembic.ini"
    migrations_dir = DATABASE_ROOT / "migrations"
    if not alembic_ini.is_file():
        raise DatabaseInitializationError(f"Missing Alembic config: {alembic_ini}")

    cfg = Config(str(alembic_ini))
    cfg.set_main_option("script_location", str(migrations_dir))
    cfg.set_main_option("sqlalchemy.url", settings.effective_database_url.replace("%", "%%"))

    logger.info("Applying pending Alembic migrations to head")
    command.upgrade(cfg, "head")


def verify_schema_ready(settings: Settings) -> set[str]:
    """Confirm all 30 required CrackLab tables exist."""
    prepare_postgres_driver()
    engine = create_engine(settings.effective_database_url, pool_pre_ping=True)
    try:
        existing = set(inspect(engine).get_table_names())
        missing = REQUIRED_TABLES - existing
        if missing:
            raise DatabaseInitializationError(
                f"Schema verification failed; missing tables: {sorted(missing)}"
            )
        logger.info(
            "Verified CrackLab schema tables",
            extra={"extra_fields": {"table_count": len(existing)}},
        )
        return existing
    finally:
        engine.dispose()


def run_initial_seed(settings: Settings) -> int:
    """Idempotently seed AZ-900, AZ-104, and AZ-400 catalog records if absent."""
    if str(REPO_ROOT) not in sys.path:
        sys.path.insert(0, str(REPO_ROOT))
    from database.seeds.certifications_seed import seed_certifications

    prepare_postgres_driver()
    engine = create_engine(settings.effective_database_url, pool_pre_ping=True)
    try:
        with Session(engine) as session:
            return seed_certifications(session)
    finally:
        engine.dispose()


class DatabaseInitSummary(TypedDict):
    """Structured summary returned by initialize_database()."""

    database_created: bool
    tables_verified: int
    certifications_seeded: int


def initialize_database(settings: Settings | None = None) -> DatabaseInitSummary:
    """Safe, idempotent database bootstrap executed on FastAPI startup."""
    cfg = settings or get_settings()
    created = ensure_database_exists(cfg)
    run_alembic_migrations(cfg)
    tables = verify_schema_ready(cfg)
    seeded = run_initial_seed(cfg) if cfg.auto_seed_catalog else 0
    return {
        "database_created": created,
        "tables_verified": len(tables),
        "certifications_seeded": seeded,
    }


if __name__ == "__main__":
    print(initialize_database())
