"""Local hardware inspection and Ollama Qwen model sizing recommendations."""

from __future__ import annotations

import ctypes
import os
import platform
import shutil
import sys
from pathlib import Path
from typing import Any


def _find_ollama_binary() -> str | None:
    found = shutil.which("ollama")
    if found:
        return found
    if sys.platform == "win32":
        local_app_data = os.environ.get("LOCALAPPDATA")
        program_files = os.environ.get("PROGRAMFILES")
        candidates = [
            Path(local_app_data) / "Programs" / "Ollama" / "ollama.exe" if local_app_data else None,
            Path(program_files) / "Ollama" / "ollama.exe" if program_files else None,
        ]
        for candidate in candidates:
            if candidate and candidate.is_file():
                return str(candidate)
    return None


def _detect_ram_gb() -> float | None:
    try:
        if sys.platform == "win32":

            class MEMORYSTATUSEX(ctypes.Structure):
                _fields_ = [
                    ("dwLength", ctypes.c_ulong),
                    ("dwMemoryLoad", ctypes.c_ulong),
                    ("ullTotalPhys", ctypes.c_ulonglong),
                    ("ullAvailPhys", ctypes.c_ulonglong),
                    ("ullTotalPageFile", ctypes.c_ulonglong),
                    ("ullAvailPageFile", ctypes.c_ulonglong),
                    ("ullTotalVirtual", ctypes.c_ulonglong),
                    ("ullAvailVirtual", ctypes.c_ulonglong),
                    ("ullAvailExtendedVirtual", ctypes.c_ulonglong),
                ]

            stat = MEMORYSTATUSEX()
            stat.dwLength = ctypes.sizeof(MEMORYSTATUSEX)
            if ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(stat)):
                return round(stat.ullTotalPhys / (1024**3), 2)
        else:
            pages = os.sysconf("SC_PHYS_PAGES")
            page_size = os.sysconf("SC_PAGE_SIZE")
            return round((pages * page_size) / (1024**3), 2)
    except Exception:
        return None
    return None


def inspect_local_hardware() -> dict[str, Any]:
    """Return local CPU/RAM/disk metrics and conservative Qwen model recommendations."""
    ram_gb = _detect_ram_gb()
    disk = shutil.disk_usage(".")
    disk_free_gb = round(disk.free / (1024**3), 2)
    ollama_path = _find_ollama_binary()
    logical_cpus = os.cpu_count() or 1

    if ram_gb is not None and ram_gb >= 28:
        recommended = "qwen3:8b"
        alternatives = ["qwen3:4b", "qwen3:14b"]
        rationale = f"{ram_gb} GB RAM detected — qwen3:8b fits comfortably with room for dev stack."
    elif ram_gb is not None and ram_gb >= 12:
        recommended = "qwen3:4b"
        alternatives = ["qwen3:8b", "qwen3:1.7b"]
        rationale = (
            f"{ram_gb} GB RAM with CPU inference — start with qwen3:4b (~2.5 GB download, "
            "num_ctx=4096, num_parallel=1) so PostgreSQL, FastAPI, and Next.js retain ample memory. "
            "Benchmark on real AZ-104/AZ-400 tasks before optionally upgrading to qwen3:8b (~5.2 GB), "
            "or use qwen3:1.7b as a faster fallback."
        )
    else:
        recommended = "qwen3:1.7b"
        alternatives = ["qwen3:4b"]
        rationale = "Conservative 1.7B model recommended for systems under 12 GB RAM."

    return {
        "os": platform.platform(),
        "cpu_logical_processors": logical_cpus,
        "ram_gb": ram_gb,
        "disk_free_gb": disk_free_gb,
        "ollama_installed": ollama_path is not None,
        "ollama_binary": ollama_path,
        "recommended_model": recommended,
        "alternative_models": alternatives,
        "recommended_num_ctx": 4096,
        "recommended_num_parallel": 1,
        "rationale": rationale,
    }
