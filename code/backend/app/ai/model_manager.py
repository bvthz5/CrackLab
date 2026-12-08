"""Local Ollama model discovery, readiness checks, processor telemetry, and no-auto-pull guard."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

import httpx

from app.ai.hardware import inspect_local_hardware
from app.ai.ollama_client import OllamaClient
from app.ai.schemas import (
    AIModelsResponse,
    AIStatusResponse,
    HardwareProfile,
    InstalledModelInfo,
    RunningModelInfo,
)
from app.core.config import Settings, get_settings
from app.core.exceptions import AIUnavailableError


def _utc_now_iso() -> str:
    return datetime.now(UTC).isoformat()


def _parse_running_models(ps_data: dict[str, Any]) -> list[RunningModelInfo]:
    running: list[RunningModelInfo] = []
    for item in ps_data.get("models", []):
        if not isinstance(item, dict):
            continue
        total_size = int(item.get("size") or 0)
        vram_size = int(item.get("size_vram") or 0)
        if total_size > 0 and vram_size > 0:
            gpu_pct = round((vram_size / total_size) * 100)
            cpu_pct = max(0, 100 - gpu_pct)
            processor = f"{gpu_pct}% GPU / {cpu_pct}% CPU" if cpu_pct > 0 else "100% GPU"
        else:
            processor = "100% CPU"
        running.append(
            RunningModelInfo(
                name=str(item.get("name", "")),
                size_gb=round(total_size / (1024**3), 2),
                processor=processor,
                context_length=item.get("context_length"),
                runner=item.get("runner"),
                expires_at=item.get("expires_at"),
            )
        )
    return running


def _parse_installed_models(
    tags_data: dict[str, Any],
    *,
    configured_model: str,
    running_names: set[str],
) -> list[InstalledModelInfo]:
    installed: list[InstalledModelInfo] = []
    for item in tags_data.get("models", []):
        if not isinstance(item, dict):
            continue
        name = str(item.get("name", ""))
        model_id = str(item.get("model", name))
        size_bytes = int(item.get("size") or 0)
        details = item.get("details") if isinstance(item.get("details"), dict) else {}
        installed.append(
            InstalledModelInfo(
                name=name,
                model=model_id,
                size_bytes=size_bytes,
                size_gb=round(size_bytes / (1024**3), 2),
                digest=item.get("digest"),
                modified_at=item.get("modified_at"),
                family=details.get("family"),
                parameter_size=details.get("parameter_size"),
                quantization_level=details.get("quantization_level"),
                is_configured=ModelManager.matches_model_name(name, configured_model),
                is_loaded=name in running_names,
            )
        )
    return installed


class ModelManager:
    """Manages local Ollama connection checks, installed model inventory, and readiness guards.

    Strict rule: NEVER invokes Ollama /api/pull automatically.
    """

    def __init__(
        self,
        *,
        client: OllamaClient | None = None,
        settings: Settings | None = None,
    ) -> None:
        self.settings = settings or (client.settings if client else get_settings())
        self.client = client or OllamaClient(self.settings)

    @staticmethod
    def matches_model_name(installed_name: str, requested_model: str) -> bool:
        """Check whether an installed Ollama model tag satisfies the requested model name."""
        if installed_name == requested_model:
            return True
        return bool(":" not in requested_model and installed_name.split(":")[0] == requested_model)

    def _inspect_ollama(
        self,
        *,
        target_model: str,
        include_ps: bool = True,
    ) -> tuple[bool, list[InstalledModelInfo], list[RunningModelInfo], str | None, str]:
        checked_at = _utc_now_iso()
        pull_cmd = f"ollama pull {target_model}"
        try:
            tags_data = self.client.get_tags(timeout=5.0)
        except httpx.HTTPError as exc:
            error_msg = (
                f"Ollama is not reachable at {self.client.base_url}. "
                f"Install Ollama from https://ollama.com/download/windows, start it, "
                f"and manually run `{pull_cmd}`. ({exc})"
            )
            return False, [], [], error_msg, checked_at

        running_models: list[RunningModelInfo] = []
        if include_ps:
            try:
                ps_data = self.client.get_ps(timeout=5.0)
                running_models = _parse_running_models(ps_data)
            except httpx.HTTPError:
                running_models = []

        running_names = {m.name for m in running_models}
        installed_models = _parse_installed_models(
            tags_data,
            configured_model=target_model,
            running_names=running_names,
        )
        return True, installed_models, running_models, None, checked_at

    def get_status(
        self,
        *,
        model_override: str | None = None,
        include_ps: bool = True,
    ) -> AIStatusResponse:
        """Return live Ollama reachability, model availability, running telemetry, and hardware."""
        target_model = (model_override or self.settings.ollama_model).strip()
        hardware = HardwareProfile.model_validate(inspect_local_hardware())
        pull_cmd = f"ollama pull {target_model}"

        reachable, installed_details, running_models, conn_error, checked_at = self._inspect_ollama(
            target_model=target_model, include_ps=include_ps
        )
        installed_names = [m.name for m in installed_details]
        model_available = reachable and any(
            self.matches_model_name(name, target_model) for name in installed_names
        )

        error_msg = conn_error
        if reachable and not model_available:
            error_msg = (
                f"Ollama is running at {self.client.base_url}, but model '{target_model}' is not "
                f"installed locally. CrackLab will not download models automatically — run "
                f"`{pull_cmd}` manually."
            )

        return AIStatusResponse(
            provider=self.settings.ai_provider,
            base_url=self.client.base_url,
            configured_model=target_model,
            num_ctx=self.settings.ollama_num_ctx,
            num_parallel=self.settings.ollama_num_parallel,
            think_enabled=self.settings.ollama_think,
            auto_download_enabled=False,
            reachable=reachable,
            model_available=model_available,
            installed_models=installed_names,
            running_models=running_models,
            last_checked_at=checked_at,
            pull_command=pull_cmd,
            install_url="https://ollama.com/download/windows",
            hardware=hardware,
            error=error_msg,
        )

    def get_models_overview(self) -> AIModelsResponse:
        """Return detailed metadata for every locally installed and currently loaded Ollama model."""
        target_model = self.settings.ollama_model
        hardware = inspect_local_hardware()
        pull_cmd = f"ollama pull {target_model}"

        reachable, installed_details, running_models, conn_error, checked_at = self._inspect_ollama(
            target_model=target_model
        )
        configured_available = reachable and any(m.is_configured for m in installed_details)

        error_msg = conn_error
        if reachable and not configured_available:
            error_msg = (
                f"Configured model '{target_model}' is not installed. Run `{pull_cmd}` manually."
            )

        return AIModelsResponse(
            provider=self.settings.ai_provider,
            base_url=self.client.base_url,
            reachable=reachable,
            configured_model=target_model,
            configured_model_available=configured_available,
            auto_download_enabled=False,
            installed_models=installed_details,
            running_models=running_models,
            recommended_model=str(hardware["recommended_model"]),
            alternative_models=list(hardware["alternative_models"]),
            pull_command=pull_cmd,
            last_checked_at=checked_at,
            error=error_msg,
        )

    def ensure_model_ready(self, *, model_override: str | None = None) -> str:
        """Validate that local Ollama is running and the requested model is installed locally."""
        status = self.get_status(model_override=model_override, include_ps=False)
        if not status.reachable:
            raise AIUnavailableError(
                message=status.error or f"Ollama is not reachable at {status.base_url}.",
                code="OLLAMA_NOT_RUNNING",
                details=[{"install_url": status.install_url, "pull_command": status.pull_command}],
            )
        if not status.model_available:
            raise AIUnavailableError(
                message=status.error or f"Model '{status.configured_model}' is not installed.",
                code="OLLAMA_MODEL_MISSING",
                details=[
                    {
                        "configured_model": status.configured_model,
                        "installed_models": status.installed_models,
                        "pull_command": status.pull_command,
                    }
                ],
            )
        return status.configured_model
