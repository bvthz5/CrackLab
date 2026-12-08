"""Tests for Phase 2 modular local AI architecture: validation, repair, safety, and API contracts."""

from __future__ import annotations

from unittest.mock import MagicMock, patch

import httpx
import pytest
from app.ai.model_manager import ModelManager
from app.ai.ollama_client import OllamaClient
from app.ai.response_validator import (
    AIValidationError,
    extract_json_text,
    parse_and_validate_json,
    repair_json_text,
    validate_json_object,
)
from app.ai.schemas import InferenceSmokeResult, MCQGenerationResult, ShortAnswerEvaluationResult
from app.core.config import Settings
from app.core.exceptions import AIUnavailableError
from fastapi.testclient import TestClient


def test_response_validator_extracts_and_repairs_controlled_json_issues() -> None:
    # 1. Strips <think> tags and fenced markdown cleanly without repair flag
    fenced = (
        "<think>internal reasoning</think>\n```json\n"
        '{"topic": "Azure NSG", "summary": "Stateful packet filter for VNet subnets.", '
        '"key_difference": "NSGs filter L3/L4 traffic while Azure Firewall inspects L3-L7 traffic."}\n```'
    )
    outcome = parse_and_validate_json(fenced, InferenceSmokeResult)
    assert outcome.repair_applied is False
    assert outcome.data.topic == "Azure NSG"

    # 2. Controlled repair fixes trailing comma and smart quotes
    malformed_trailing = (
        "Here is your JSON:\n"
        "{\u201ctopic\u201d: \u201cAzure Firewall\u201d, "
        '"summary": "Managed cloud-native firewall protecting Azure VNets.", '
        '"key_difference": "Supports FQDN filtering and threat intelligence.",}'
    )
    repaired_outcome = parse_and_validate_json(malformed_trailing, InferenceSmokeResult)
    assert repaired_outcome.repair_applied is True
    assert "removed_trailing_commas" in repaired_outcome.repair_steps
    assert repaired_outcome.data.topic == "Azure Firewall"

    # 3. Controlled repair closes missing final brace if cleanly unbalanced
    truncated_brace = (
        '{"topic": "RBAC", "summary": "Role-based access control for Azure resources.", '
        '"key_difference": "RBAC manages control plane permissions rather than Entra directory roles."'
    )
    closed_text, steps = repair_json_text(extract_json_text(truncated_brace))
    assert "closed_unbalanced_delimiters" in steps
    assert closed_text.endswith("}")
    assert parse_and_validate_json(truncated_brace, InferenceSmokeResult).repair_applied is True


def test_response_validator_rejects_unparseable_and_malformed_mcq_schemas() -> None:
    # 1. Completely invalid non-JSON text is rejected
    with pytest.raises(AIValidationError):
        parse_and_validate_json("Sorry, I cannot output JSON today.", InferenceSmokeResult)

    # 2. Empty payload is rejected
    with pytest.raises(AIValidationError):
        parse_and_validate_json("   ", InferenceSmokeResult)

    # 3. Missing required key in freeform JSON object is rejected
    with pytest.raises(AIValidationError) as exc_info:
        validate_json_object('{"service": "Azure Bastion"}', required_keys=["service", "purpose"])
    assert "purpose" in exc_info.value.message

    # 4. Malformed MCQ with TWO correct answers for single_choice MUST be rejected
    bad_mcq_json = """
    {
      "certification": "AZ-104",
      "topic": "Azure Locks",
      "questions": [
        {
          "question_type": "single_choice",
          "difficulty": "brutal",
          "scenario_text": "A resource group has a ReadOnly lock.",
          "question_text": "Which operations are blocked by a ReadOnly lock on a Storage Account?",
          "required_selections": 1,
          "explanation": "ReadOnly blocks POST actions such as listKeys.",
          "options": [
            {"option_key": "A", "option_text": "listKeys POST call", "is_correct": true, "distractor_explanation": "Blocked."},
            {"option_key": "B", "option_text": "Deleting the storage account", "is_correct": true, "distractor_explanation": "Also blocked."},
            {"option_key": "C", "option_text": "Reading blobs via SAS", "is_correct": false, "distractor_explanation": "Data plane reads succeed."}
          ]
        }
      ]
    }
    """
    with pytest.raises(AIValidationError) as mcq_err:
        parse_and_validate_json(bad_mcq_json, MCQGenerationResult)
    assert "exactly 1 correct option" in mcq_err.value.message

    # 5. Evaluation score exceeding max_score MUST be rejected
    bad_eval_json = (
        '{"is_correct": true, "score": 5.0, "max_score": 2.0, '
        '"feedback": "Score exceeds maximum allowed.", "suggested_answer": "listKeys is POST."}'
    )
    with pytest.raises(AIValidationError):
        parse_and_validate_json(bad_eval_json, ShortAnswerEvaluationResult)


def test_ollama_client_retries_invalid_json_then_rejects_after_exhaustion() -> None:
    cfg = Settings(
        app_env="testing",
        ollama_base_url="http://127.0.0.1:19999",
        ollama_model="qwen3:4b",
        ai_max_retries=1,
    )
    client = OllamaClient(cfg)

    bad_http_response = MagicMock(spec=httpx.Response)
    bad_http_response.status_code = 200
    bad_http_response.json.return_value = {"message": {"content": "NOT_JSON_AT_ALL"}}
    bad_http_response.raise_for_status.return_value = None

    with (
        patch.object(OllamaClient, "require_ready", return_value="qwen3:4b"),
        patch("httpx.Client.post", return_value=bad_http_response) as mock_post,
    ):
        with pytest.raises(AIUnavailableError) as err:
            client.generate_structured_with_metadata(
                system_prompt="Return JSON.",
                user_prompt="Test invalid JSON handling.",
                response_model=InferenceSmokeResult,
            )
        assert err.value.code == "OLLAMA_INVALID_JSON"
        # 1 initial attempt + 1 retry = 2 calls
        assert mock_post.call_count == 2


def test_ai_endpoints_offline_and_request_validation_contracts(client: TestClient) -> None:
    # 1. GET /api/ai/status reports last_checked_at and clear offline error
    status_resp = client.get("/api/ai/status")
    assert status_resp.status_code == 200
    st = status_resp.json()
    assert st["reachable"] is False
    assert st["model_available"] is False
    assert st["last_checked_at"]
    assert st["auto_download_enabled"] is False
    assert st["error"]

    # 2. GET /api/ai/models reports offline status cleanly (never auto-pulls)
    models_resp = client.get("/api/ai/models")
    assert models_resp.status_code == 200
    m = models_resp.json()
    assert m["reachable"] is False
    assert m["configured_model"] == "qwen3:4b"
    assert m["installed_models"] == []
    assert m["auto_download_enabled"] is False
    assert m["last_checked_at"]

    # 3. POST /api/ai/test returns 503 OLLAMA_NOT_RUNNING when offline (no fake data)
    test_resp = client.post("/api/ai/test", json={"mode": "text"})
    assert test_resp.status_code == 503
    assert test_resp.json()["error"]["code"] == "OLLAMA_NOT_RUNNING"

    # 4. POST /api/ai/generate returns 503 when offline (both text and streaming)
    gen_resp = client.post("/api/ai/generate", json={"task": "text", "prompt": "Hello Azure"})
    assert gen_resp.status_code == 503
    assert gen_resp.json()["error"]["code"] == "OLLAMA_NOT_RUNNING"

    stream_resp = client.post(
        "/api/ai/generate", json={"task": "text", "prompt": "Hello Azure", "stream": True}
    )
    assert stream_resp.status_code == 503
    assert stream_resp.json()["error"]["code"] == "OLLAMA_NOT_RUNNING"

    # 5. Schema validation rejects invalid task combinations with 422
    bad_eval = client.post(
        "/api/ai/generate",
        json={"task": "evaluate_answer", "prompt": "What is Azure Bastion?"},
    )
    assert bad_eval.status_code == 422

    bad_stream = client.post(
        "/api/ai/generate",
        json={"task": "json", "prompt": "Return JSON", "stream": True},
    )
    assert bad_stream.status_code == 422


def test_model_manager_missing_model_never_downloads() -> None:
    cfg = Settings(
        app_env="testing",
        ollama_base_url="http://127.0.0.1:19999",
        ollama_model="qwen3:8b",
    )
    client = OllamaClient(cfg)
    manager = ModelManager(client=client, settings=cfg)

    with (
        patch.object(
            client,
            "get_tags",
            return_value={
                "models": [{"name": "qwen3:4b", "model": "qwen3:4b", "size": 2500000000}]
            },
        ),
        patch.object(client, "get_ps", return_value={"models": []}),
    ):
        status = manager.get_status()
        assert status.reachable is True
        assert status.model_available is False
        assert status.installed_models == ["qwen3:4b"]
        assert "ollama pull qwen3:8b" in (status.error or "")

        with pytest.raises(AIUnavailableError) as err:
            manager.ensure_model_ready()
        assert err.value.code == "OLLAMA_MODEL_MISSING"
