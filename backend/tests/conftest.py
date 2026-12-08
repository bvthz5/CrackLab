"""Pytest fixtures providing isolated Alembic-migrated 30-table test databases."""

from collections.abc import Generator
from pathlib import Path

import pytest
from app.core.config import Settings
from app.db.init_db import initialize_database
from app.db.session import create_db_engine, get_db
from app.main import create_app
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker


@pytest.fixture
def test_settings(tmp_path: Path) -> Settings:
    db_file = tmp_path / "cracklab_test.db"
    return Settings(
        app_env="testing",
        log_level="WARNING",
        database_url=f"sqlite:///{db_file.as_posix()}",
        auto_init_db=False,
        auto_seed_catalog=True,
        ollama_base_url="http://127.0.0.1:19999",
        ollama_model="qwen3:4b",
        ollama_num_ctx=4096,
        ollama_num_parallel=1,
    )


@pytest.fixture
def db_engine(test_settings: Settings):
    initialize_database(test_settings)
    engine = create_db_engine(test_settings.effective_database_url)
    try:
        yield engine
    finally:
        engine.dispose()


@pytest.fixture
def db_session(db_engine) -> Generator[Session, None, None]:
    factory = sessionmaker(bind=db_engine, class_=Session, autoflush=False, expire_on_commit=False)
    session = factory()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture
def client(test_settings: Settings, db_engine) -> Generator[TestClient, None, None]:
    factory = sessionmaker(bind=db_engine, class_=Session, autoflush=False, expire_on_commit=False)

    def override_get_db() -> Generator[Session, None, None]:
        session = factory()
        try:
            yield session
        finally:
            session.close()

    app = create_app(settings=test_settings)
    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as tc:
        yield tc
