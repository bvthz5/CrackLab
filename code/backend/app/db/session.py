"""Lazy SQLAlchemy 2.x engine, session factory, and FastAPI dependency."""

from collections.abc import Generator
from functools import lru_cache

from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import Settings, get_settings
from app.db.driver import prepare_postgres_driver


def create_db_engine(database_url: str) -> Engine:
    prepare_postgres_driver()
    kwargs: dict[str, object] = {"pool_pre_ping": True}
    if database_url.startswith("postgresql"):
        kwargs["pool_size"] = 10
        kwargs["max_overflow"] = 20
    return create_engine(database_url, **kwargs)


@lru_cache(maxsize=1)
def get_engine() -> Engine:
    return create_db_engine(get_settings().effective_database_url)


@lru_cache(maxsize=1)
def get_session_factory() -> sessionmaker[Session]:
    return sessionmaker(
        bind=get_engine(),
        class_=Session,
        autoflush=False,
        expire_on_commit=False,
    )


def reset_engine_cache() -> None:
    if get_engine.cache_info().currsize > 0:
        get_engine().dispose()
    get_session_factory.cache_clear()
    get_engine.cache_clear()


def get_db() -> Generator[Session, None, None]:
    session = get_session_factory()()
    try:
        yield session
    finally:
        session.close()


def check_database_health(settings: Settings | None = None) -> tuple[bool, str | None]:
    """Return (is_healthy, error_message)."""
    try:
        eng = (
            create_db_engine(settings.effective_database_url)
            if settings is not None
            else get_engine()
        )
        try:
            with eng.connect() as conn:
                conn.execute(text("SELECT 1"))
            return True, None
        finally:
            if settings is not None:
                eng.dispose()
    except Exception as exc:
        return False, str(exc)
