"""Comprehensive tests covering DB init, ingestion, AI contracts, QC, non-repetition, exams, revision, and written grading."""

from __future__ import annotations

from typing import TypeVar
from unittest.mock import patch
from uuid import UUID

import pytest
from app.ai.ollama_client import OllamaClient, _extract_json_text
from app.core.config import Settings
from app.core.exceptions import AIUnavailableError
from app.db.init_db import (
    REQUIRED_TABLES,
    DatabaseInitializationError,
    initialize_database,
    quote_pg_identifier,
)
from app.exam_engine.deduplicator import (
    build_token_fingerprint,
    cosine_similarity,
    normalize_question_text,
)
from app.exam_engine.mcq_generator import GeneratedMCQBatchPayload, generate_mcq_batch
from app.exam_engine.quality_control import validate_mcq_candidate
from app.exam_engine.revision_engine import create_revision_exam
from app.exam_engine.written_evaluator import (
    AIWrittenGradePayload,
    submit_and_evaluate_written_answer,
)
from app.notes_engine.generator import GeneratedNotePayload, generate_structured_note
from fastapi.testclient import TestClient
from pydantic import BaseModel
from sqlalchemy.orm import Session

T = TypeVar("T", bound=BaseModel)


class StubOllamaClient(OllamaClient):
    """Deterministic test double verifying structured schema contracts without faking runtime Ollama."""

    def __init__(self, responses: list[BaseModel]) -> None:
        super().__init__(
            Settings(
                app_env="testing",
                ollama_model="qwen3:4b",
                ollama_num_ctx=4096,
                ollama_num_parallel=1,
            )
        )
        self._responses = list(responses)

    def generate_structured(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        response_model: type[T],
        temperature: float | None = None,
    ) -> T:
        item = self._responses.pop(0)
        return response_model.model_validate(item.model_dump())


def test_db_init_30_tables_and_identifier_safety(test_settings: Settings) -> None:
    assert len(REQUIRED_TABLES) == 33
    assert quote_pg_identifier("cracklab") == '"cracklab"'
    with pytest.raises(DatabaseInitializationError):
        quote_pg_identifier("cracklab; DROP DATABASE postgres;")

    summary = initialize_database(test_settings)
    assert summary["tables_verified"] >= 33
    # Idempotent re-run must not re-seed or wipe data
    summary2 = initialize_database(test_settings)
    assert summary2["certifications_seeded"] == 0


def test_ollama_offline_returns_clear_error_not_fake_data(client: TestClient) -> None:
    status_resp = client.get("/api/ai/status")
    assert status_resp.status_code == 200
    body = status_resp.json()
    assert body["reachable"] is False
    assert body["model_available"] is False
    assert body["configured_model"] == "qwen3:4b"
    assert body["num_ctx"] == 4096
    assert body["num_parallel"] == 1
    assert body["think_enabled"] is False
    assert isinstance(body["running_models"], list)
    assert body["auto_download_enabled"] is False
    assert "ollama pull qwen3:4b" in body["pull_command"]
    assert body["error"]

    # Attempting POST /api/ai/test-inference when Ollama is offline MUST return 503 (never fake)
    inf_resp = client.post("/api/ai/test-inference")
    assert inf_resp.status_code == 503
    assert inf_resp.json()["error"]["code"] == "OLLAMA_NOT_RUNNING"

    # Non-loopback Ollama URL MUST be rejected so Ollama is never exposed publicly
    with pytest.raises(ValueError):
        Settings(app_env="testing", ollama_base_url="http://0.0.0.0:11434")

    # Attempting live generation when Ollama is unreachable MUST fail with AIUnavailableError
    cert_id = client.get("/api/certifications/AZ-104").json()["id"]
    with pytest.raises(AIUnavailableError):
        OllamaClient(
            Settings(app_env="testing", ollama_base_url="http://127.0.0.1:19999")
        ).require_ready()

    # Verify Qwen3 <think> tag extraction works cleanly
    raw = '<think>reasoning...</think>```json\n{"status": "ok"}\n```'
    assert _extract_json_text(raw) == '{"status": "ok"}'
    assert cert_id


def test_resource_ingestion_dedup_chunking_and_reprocess(client: TestClient) -> None:
    cert = client.get("/api/certifications/AZ-104").json()
    md_text = (
        "# Azure RBAC Architecture\n\n"
        "Role-Based Access Control enforces least privilege using Role Assignments.\n\n"
        "## CLI Examples\n\n"
        "```bash\naz role assignment create --assignee user@contoso.com --role Reader\n```"
    )
    resp = client.post(
        "/api/resources/text",
        json={
            "title": "AZ-104 RBAC Study Guide",
            "raw_text": md_text,
            "resource_type": "markdown",
            "certification_id": cert["id"],
            "topic_label": "RBAC",
        },
    )
    assert resp.status_code == 201
    res = resp.json()
    assert res["chunk_count"] >= 1
    assert "Azure RBAC Architecture" in res["extracted_headings"]

    # Duplicate content must be rejected cleanly
    dup = client.post(
        "/api/resources/text",
        json={
            "title": "Duplicate Copy",
            "raw_text": md_text,
            "resource_type": "markdown",
            "certification_id": cert["id"],
        },
    )
    assert dup.status_code == 409

    # Reprocess succeeds without deleting resource
    reproc = client.post(f"/api/resources/{res['id']}/reprocess")
    assert reproc.status_code == 200
    chunks = client.get(f"/api/resources/{res['id']}/chunks").json()
    assert any(c["has_code_or_table"] for c in chunks)


def test_notes_generation_and_updates(client: TestClient, db_session: Session) -> None:
    cert = client.get("/api/certifications/AZ-104").json()
    stub = StubOllamaClient(
        [
            GeneratedNotePayload.model_validate(
                {
                    "title": "Azure RBAC & Deny Assignments",
                    "summary": "Deep architectural guide covering Azure RBAC evaluation, scopes, and locks.",
                    "sections": [
                        {
                            "section_key": "concept_explanation",
                            "heading": "Concept Explanation",
                            "content_markdown": "Azure RBAC uses additive allow rules combined with explicit Deny assignments.",
                            "is_source_supported": True,
                            "source_notes": "Grounded in Microsoft Learn RBAC guide.",
                        },
                        {
                            "section_key": "purpose",
                            "heading": "Purpose",
                            "content_markdown": "Provides fine-grained access control over Azure Resource Manager resources.",
                            "is_source_supported": True,
                        },
                        {
                            "section_key": "how_it_works",
                            "heading": "How It Works",
                            "content_markdown": "ARM evaluates Deny assignments first, then Role Assignments across Management Group, Subscription, RG, and Resource.",
                            "is_source_supported": True,
                        },
                        {
                            "section_key": "azure_cli_commands",
                            "heading": "Azure CLI Commands",
                            "content_markdown": "```bash\naz role assignment list --all\n```",
                            "is_source_supported": True,
                        },
                        {
                            "section_key": "exam_key_points",
                            "heading": "Exam-Focused Key Points",
                            "content_markdown": "Contributor cannot assign RBAC roles; User Access Administrator can.",
                            "is_source_supported": True,
                        },
                    ],
                }
            )
        ]
    )
    note = generate_structured_note(
        db_session,
        certification_id=UUID(cert["id"]),
        topic_title="Azure RBAC",
        ai_client=stub,
    )
    assert len(note.sections) == 5

    # Bookmark & mark understood via API
    patch_resp = client.patch(
        f"/api/notes/{note.id}",
        json={"is_bookmarked": True, "revision_status": "understood"},
    )
    assert patch_resp.status_code == 200
    assert patch_resp.json()["is_bookmarked"] is True
    assert patch_resp.json()["revision_status"] == "understood"


def test_mcq_qc_deduplication_non_repetition_scoring_and_revision(
    client: TestClient,
    db_session: Session,
) -> None:
    cert = client.get("/api/certifications/AZ-104").json()
    cert_id = UUID(cert["id"])
    domain_id = UUID(cert["domains"][0]["id"])
    topic_id = UUID(cert["domains"][0]["topics"][0]["id"])

    # 1. QC rejects invalid single_choice with 2 correct answers
    ok, errs = validate_mcq_candidate(
        {
            "question_type": "single_choice",
            "difficulty": "brutal",
            "question_text": "Which role grants RBAC role assignment rights in Azure?",
            "explanation": "User Access Administrator grants role assignment permissions.",
            "required_selections": 1,
            "options": [
                {
                    "option_key": "A",
                    "option_text": "Owner",
                    "is_correct": True,
                    "distractor_explanation": "Grants full access.",
                },
                {
                    "option_key": "B",
                    "option_text": "UAA",
                    "is_correct": True,
                    "distractor_explanation": "Grants RBAC rights.",
                },
                {
                    "option_key": "C",
                    "option_text": "Reader",
                    "is_correct": False,
                    "distractor_explanation": "Read-only.",
                },
            ],
        }
    )
    assert ok is False and errs

    # 2. Normalized + cosine similarity catches shallow VM1 -> VM2 paraphrase
    n1 = normalize_question_text(
        "VM1 in VNet1 cannot reach Storage1 via Private Endpoint", "Which DNS zone is required?"
    )
    n2 = normalize_question_text(
        "VM9 in VNet4 cannot reach Storage7 via Private Endpoint", "Which DNS zone is required?"
    )
    assert n1 == n2
    assert cosine_similarity(
        build_token_fingerprint(n1), build_token_fingerprint(n2)
    ) == pytest.approx(1.0, abs=1e-4)

    # 3. Run AI generation pipeline (with 1 valid, 1 duplicate, 1 QC-invalid candidate)
    batch_payload = GeneratedMCQBatchPayload.model_validate(
        {
            "questions": [
                {
                    "question_type": "single_choice",
                    "difficulty": "brutal",
                    "scenario_text": "A hub-spoke Azure network routes 0.0.0.0/0 to an NVA in the hub VNet.",
                    "question_text": "Why does traffic to AzureBastionSubnet fail when the same UDR is associated with it?",
                    "required_selections": 1,
                    "explanation": "AzureBastionSubnet does not support a 0.0.0.0/0 UDR overriding default Internet routing for the control plane.",
                    "options": [
                        {
                            "option_key": "A",
                            "option_text": "AzureBastionSubnet rejects 0.0.0.0/0 UDRs that break Bastion control-plane egress.",
                            "is_correct": True,
                            "distractor_explanation": "Correct per Microsoft Learn Bastion networking requirements.",
                        },
                        {
                            "option_key": "B",
                            "option_text": "Azure Bastion requires BGP peering enabled on the spoke VNet.",
                            "is_correct": False,
                            "distractor_explanation": "BGP is not required for Bastion.",
                        },
                        {
                            "option_key": "C",
                            "option_text": "AzureBastionSubnet must use a /28 prefix.",
                            "is_correct": False,
                            "distractor_explanation": "Minimum prefix is /26, not /28.",
                        },
                        {
                            "option_key": "D",
                            "option_text": "NSGs cannot be associated with AzureBastionSubnet.",
                            "is_correct": False,
                            "distractor_explanation": "NSGs with documented Bastion rules are supported.",
                        },
                    ],
                    "tags": ["networking", "bastion", "udr"],
                    "source_title": "Azure Bastion Docs",
                },
                # Duplicate of question 1 -> must be rejected by deduplicator
                {
                    "question_type": "single_choice",
                    "difficulty": "brutal",
                    "scenario_text": "A hub-spoke Azure network routes 0.0.0.0/0 to an NVA in the hub VNet.",
                    "question_text": "Why does traffic to AzureBastionSubnet fail when the same UDR is associated with it?",
                    "required_selections": 1,
                    "explanation": "Duplicate stem must be caught automatically.",
                    "options": [
                        {
                            "option_key": "A",
                            "option_text": "Option 1 text",
                            "is_correct": True,
                            "distractor_explanation": "Explanation 1.",
                        },
                        {
                            "option_key": "B",
                            "option_text": "Option 2 text",
                            "is_correct": False,
                            "distractor_explanation": "Explanation 2.",
                        },
                        {
                            "option_key": "C",
                            "option_text": "Option 3 text",
                            "is_correct": False,
                            "distractor_explanation": "Explanation 3.",
                        },
                    ],
                },
                # Second distinct valid question
                {
                    "question_type": "single_choice",
                    "difficulty": "brutal",
                    "scenario_text": "An Azure Storage account has a ReadOnly resource lock applied at the resource group level.",
                    "question_text": "Why do administrators fail to retrieve Storage Account keys via Azure Portal?",
                    "required_selections": 1,
                    "explanation": "listKeys is a POST control-plane action, which ReadOnly locks explicitly block.",
                    "options": [
                        {
                            "option_key": "A",
                            "option_text": "listKeys uses a POST operation blocked by ReadOnly locks.",
                            "is_correct": True,
                            "distractor_explanation": "Correct: ReadOnly blocks all POST requests including listKeys.",
                        },
                        {
                            "option_key": "B",
                            "option_text": "Storage keys require Global Administrator in Entra ID.",
                            "is_correct": False,
                            "distractor_explanation": "Azure RBAC, not Entra Global Admin, controls listKeys.",
                        },
                        {
                            "option_key": "C",
                            "option_text": "ReadOnly locks disable HTTPS endpoints.",
                            "is_correct": False,
                            "distractor_explanation": "Data-plane reads remain unaffected.",
                        },
                    ],
                    "tags": ["governance", "locks", "storage"],
                },
            ]
        }
    )
    batch, approved = generate_mcq_batch(
        db_session,
        certification_id=cert_id,
        count=2,
        difficulty="brutal",
        domain_id=domain_id,
        topic_id=topic_id,
        ai_client=StubOllamaClient([batch_payload]),
    )
    assert batch.approved_count == 2
    assert batch.duplicate_rejected_count == 1
    assert len(approved) == 2

    # 4. Start Exam 1 with 1 question -> verify answer-key isolation
    exam1 = client.post(
        "/api/mcq/exams/start",
        json={
            "certification_id": str(cert_id),
            "question_count": 1,
            "duration_minutes": 15,
            "difficulty": "brutal",
            "exclude_previously_exposed": True,
        },
    ).json()
    assert len(exam1["questions"]) == 1
    q1 = exam1["questions"][0]
    assert "explanation" not in q1
    for opt in q1["options"]:
        assert "is_correct" not in opt
        assert "distractor_explanation" not in opt

    # Premature results request MUST return 403
    assert client.get(f"/api/mcq/exams/{exam1['session_id']}/results").status_code == 403

    # Answer WRONG intentionally (option B is wrong on both questions) and submit
    client.put(
        f"/api/mcq/exams/{exam1['session_id']}/answers",
        json={
            "session_question_id": q1["session_question_id"],
            "selected_option_keys": ["B"],
            "is_flagged": True,
        },
    )
    res1 = client.post(f"/api/mcq/exams/{exam1['session_id']}/submit").json()
    assert res1["summary"]["incorrect_count"] == 1
    assert res1["summary"]["percentage_score"] == "0.00"

    # 5. Start Exam 2 -> Non-repetition MUST pick the OTHER unexposed question!
    exam2 = client.post(
        "/api/mcq/exams/start",
        json={
            "certification_id": str(cert_id),
            "question_count": 1,
            "duration_minutes": 15,
            "difficulty": "brutal",
            "exclude_previously_exposed": True,
        },
    ).json()
    assert exam2["questions"][0]["question_text"] != q1["question_text"]

    # 6. Error Review MUST list the missed question from Exam 1
    incorrect = client.get(
        f"/api/revision/incorrect?certification_id={cert_id}&only_unresolved=true"
    ).json()
    assert len(incorrect) == 1
    assert incorrect[0]["times_wrong"] == 1
    assert incorrect[0]["is_resolved"] is False

    # 7. Mode A Revision Exam -> Answer CORRECTLY ("A") -> History preserved AND is_resolved=True!
    rev_a = client.post(
        "/api/revision/exams/start",
        json={
            "certification_id": str(cert_id),
            "revision_mode": "mode_a_original_errors",
            "only_unresolved": True,
            "min_times_wrong": 1,
            "question_count": 5,
            "duration_minutes": 10,
        },
    ).json()
    assert rev_a["session_type"] == "revision_original"
    rq = rev_a["questions"][0]
    client.put(
        f"/api/mcq/exams/{rev_a['session_id']}/answers",
        json={
            "session_question_id": rq["session_question_id"],
            "selected_option_keys": ["A"],
            "is_flagged": False,
        },
    )
    rev_res = client.post(f"/api/mcq/exams/{rev_a['session_id']}/submit").json()
    assert rev_res["summary"]["percentage_score"] == "100.00"

    # Historical record MUST NOT be deleted, only marked resolved with times_wrong preserved!
    all_inc = client.get(
        f"/api/revision/incorrect?certification_id={cert_id}&only_unresolved=false"
    ).json()
    assert len(all_inc) == 1
    assert all_inc[0]["times_wrong"] == 1
    assert all_inc[0]["times_retried_correctly"] == 1
    assert all_inc[0]["is_resolved"] is True

    # 8. Mode B Revision Exam generates brand-new question via Ollama
    mode_b_payload = GeneratedMCQBatchPayload.model_validate(
        {
            "questions": [
                {
                    "question_type": "single_choice",
                    "difficulty": "brutal",
                    "scenario_text": "Your DevOps pipeline runs Terraform against a storage-backed remote state container with a CanNotDelete lock.",
                    "question_text": "What happens when a CanNotDelete lock is placed on the resource group hosting a Blob container?",
                    "required_selections": 1,
                    "explanation": "CanNotDelete prevents deletion of the storage account and resource group while permitting normal blob read/write operations.",
                    "options": [
                        {
                            "option_key": "A",
                            "option_text": "Blob writes continue working, while deleting the storage account is blocked.",
                            "is_correct": True,
                            "distractor_explanation": "Correct behavior of CanNotDelete lock.",
                        },
                        {
                            "option_key": "B",
                            "option_text": "All POST operations including listKeys are blocked.",
                            "is_correct": False,
                            "distractor_explanation": "That describes ReadOnly locks, not CanNotDelete.",
                        },
                        {
                            "option_key": "C",
                            "option_text": "Individual blobs cannot be overwritten.",
                            "is_correct": False,
                            "distractor_explanation": "Locks apply to ARM control plane, not blob overwrites.",
                        },
                    ],
                }
            ]
        }
    )
    rev_b_session = create_revision_exam(
        db_session,
        certification_id=cert_id,
        revision_mode="mode_b_fresh_on_mistakes",
        only_unresolved=False,
        question_count=1,
        ai_client=StubOllamaClient([mode_b_payload]),
    )
    assert rev_b_session.session_type == "revision_fresh"


def test_written_exam_deterministic_and_ai_rubric_evaluation(
    client: TestClient,
    db_session: Session,
) -> None:
    cert_id = client.get("/api/certifications/AZ-400").json()["id"]

    # Deterministic command question (`ss`)
    q_cmd = client.post(
        "/api/written-exam/questions",
        json={
            "certification_id": cert_id,
            "answer_format": "command",
            "grading_mode": "deterministic",
            "difficulty": "intermediate",
            "prompt_text": "Which Linux command displays listening TCP and UDP ports?",
            "expected_answer": "ss",
            "accepted_alternatives": ["ss -tuln", "ss -tulnp"],
            "command_aliases": ["netstat"],
            "exact_syntax_required": False,
            "explanation": "`ss` inspects Linux sockets and replaces legacy `netstat`.",
            "max_marks": "2.00",
        },
    ).json()

    # Exact + flags + alias + whitespace normalization all grade deterministically WITHOUT Ollama
    eval_1 = client.post(
        "/api/written-exam/submit",
        json={"written_question_id": q_cmd["id"], "user_answer": "  `SS`  "},
    ).json()
    assert eval_1["evaluation_method"] == "deterministic"
    assert eval_1["is_correct"] is True
    assert eval_1["marks_awarded"] == "2.00"

    eval_flags = client.post(
        "/api/written-exam/submit",
        json={"written_question_id": q_cmd["id"], "user_answer": "ss -lntu"},
    ).json()
    assert eval_flags["is_correct"] is True

    eval_alias = client.post(
        "/api/written-exam/submit",
        json={"written_question_id": q_cmd["id"], "user_answer": "netstat"},
    ).json()
    assert eval_alias["is_correct"] is True
    assert eval_alias["matched_rule"] == "command_alias_match"

    eval_wrong = client.post(
        "/api/written-exam/submit",
        json={"written_question_id": q_cmd["id"], "user_answer": "ls -la"},
    ).json()
    assert eval_wrong["is_correct"] is False
    assert eval_wrong["marks_awarded"] == "0.00"

    # Descriptive AI rubric question
    q_desc = client.post(
        "/api/written-exam/questions",
        json={
            "certification_id": cert_id,
            "answer_format": "scenario_explanation",
            "grading_mode": "ai_rubric",
            "difficulty": "brutal",
            "prompt_text": "Explain how OIDC workload identity federation eliminates stored client secrets in Azure Pipelines.",
            "expected_answer": "Azure Pipelines exchanges a short-lived signed OIDC token with Microsoft Entra ID federated credentials.",
            "required_concepts": [
                "short-lived OIDC token",
                "Entra federated identity credential",
                "no stored secret rotation",
            ],
            "max_marks": "5.00",
        },
    ).json()

    stub_grader = StubOllamaClient(
        [
            AIWrittenGradePayload.model_validate(
                {
                    "is_correct": True,
                    "marks_awarded": 4.5,
                    "explanation": "Accurately explains OIDC token exchange with Entra federated credentials.",
                    "missing_points": ["Mention explicit subject/issuer claim matching."],
                    "improvement_suggestions": [
                        "Include exact subject claim format for branch/environment scoping."
                    ],
                    "rubric_breakdown": [
                        {
                            "criterion": "Technical Correctness",
                            "marks_awarded": 4.5,
                            "max_marks": 5.0,
                            "notes": "Strong explanation.",
                        }
                    ],
                }
            )
        ]
    )
    _sub, ev = submit_and_evaluate_written_answer(
        db_session,
        written_question_id=UUID(q_desc["id"]),
        user_answer="The pipeline requests a short-lived OIDC JWT trusted by an Entra ID federated credential, removing client secrets.",
        ai_client=stub_grader,
    )
    assert ev.evaluation_method == "ai_rubric"
    assert float(ev.marks_awarded) == 4.5

    # Verify dashboard aggregates cleanly
    dash = client.get("/api/dashboard").json()
    assert len(dash["certifications"]) == 3
    with patch("app.api.routes.health.check_database_health", return_value=(True, None)):
        assert client.get("/api/health/ready").status_code == 200
