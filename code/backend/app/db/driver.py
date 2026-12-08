"""Cross-platform PostgreSQL libpq discovery for psycopg v3 on Windows."""

from __future__ import annotations

import os
import sys
from pathlib import Path

_PREPARED = False


def prepare_postgres_driver() -> None:
    """Allow psycopg v3 to load signed PostgreSQL libpq.dll if psycopg_binary is blocked."""
    global _PREPARED
    if _PREPARED:
        return
    _PREPARED = True

    if sys.platform != "win32":
        return

    pg_root = Path(r"C:\Program Files\PostgreSQL")
    if not pg_root.is_dir():
        return

    candidates = sorted(pg_root.glob("*/bin/libpq.dll"), reverse=True)
    if not candidates:
        return

    bin_dir = str(candidates[0].parent)
    current_path = os.environ.get("PATH", "")
    if bin_dir.lower() not in current_path.lower():
        os.environ["PATH"] = f"{bin_dir}{os.pathsep}{current_path}"

    if "PSYCOPG_IMPL" not in os.environ:
        try:
            import psycopg_binary  # noqa: F401
        except Exception:
            os.environ["PSYCOPG_IMPL"] = "python"
