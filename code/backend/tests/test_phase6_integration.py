"""Phase 6 backend integration tests: Global Search, enriched Dashboard, Weak Topics, Revision, and AI Config."""

from __future__ import annotations

from fastapi.testclient import TestClient


def _seed_sample_study_data(client: TestClient) -> dict[str, str]:
    certs = client.get("/api/certifications").json()
    az104 = next(c for c in certs if c["code"] == "AZ-104")
    domain = az104["domains"][0]
    topic = domain["topics"][0]

    # 1. Text resource
    res = client.post(
        "/api/resources/text",
        json={
            "title": "AZ-104 Entra RBAC Study Guide",
            "raw_text": (
                "Azure RBAC enforces least privilege access across management groups, subscriptions, "
                "resource groups, and resources using role assignments and custom role JSON definitions."
            ),
            "resource_type": "text",
            "certification_id": az104["id"],
            "domain_id": domain["id"],
            "topic_label": topic["name"],
        },
    )
    assert res.status_code == 201
    resource_id = res.json()["id"]

    # 2. Note
    note = client.post(
        "/api/notes",
        json={
            "certification_id": az104["id"],
            "domain_id": domain["id"],
            "topic_id": topic["id"],
            "title": "RBAC Scope Inheritance Deep Dive",
            "summary": "Explains management group to resource scope inheritance and deny assignments.",
            "sections": [
                {
                    "section_key": "introduction",
                    "heading": "Introduction",
                    "content_markdown": "RBAC assignments are additive across parent and child scopes.",
                    "is_source_supported": True,
                    "grounding_type": "directly_supported",
                    "source_notes": "Official RBAC guide",
                    "sort_order": 1,
                }
            ],
        },
    )
    assert note.status_code == 201
    note_id = note.json()["id"]

    # 3. MCQ question
    mcq = client.post(
        "/api/mcq/questions",
        json={
            "certification_id": az104["id"],
            "domain_id": domain["id"],
            "topic_id": topic["id"],
            "question_type": "single_choice",
            "difficulty": "brutal",
            "scenario_text": "An enterprise subscription has a ReadOnly lock on a resource group.",
            "question_text": "Which operation fails even for a Subscription Owner on a ReadOnly-locked storage account?",
            "required_selections": 1,
            "explanation": "List Keys is a POST action and fails under a ReadOnly resource lock.",
            "options": [
                {
                    "option_key": "A",
                    "option_text": "Listing Storage Account access keys via ARM POST action",
                    "is_correct": True,
                    "distractor_explanation": "Correct: ReadOnly locks block POST actions including listKeys.",
                },
                {
                    "option_key": "B",
                    "option_text": "Viewing Storage Account properties in Azure Portal",
                    "is_correct": False,
                    "distractor_explanation": "GET operations remain permitted under ReadOnly locks.",
                },
                {
                    "option_key": "C",
                    "option_text": "Reading Azure Activity Log entries for the resource group",
                    "is_correct": False,
                    "distractor_explanation": "Activity log queries are read operations and still succeed.",
                },
            ],
            "source_title": "Microsoft Learn Resource Locks",
            "source_url_or_path": "https://learn.microsoft.com/en-us/azure/azure-resource-manager/management/lock-resources",
        },
    )
    assert mcq.status_code == 201
    question_id = mcq.json()["id"]

    # 4. Written question
    wq = client.post(
        "/api/written-exam/questions",
        json={
            "certification_id": az104["id"],
            "domain_id": domain["id"],
            "topic_id": topic["id"],
            "answer_format": "command",
            "grading_mode": "deterministic",
            "difficulty": "expert",
            "prompt_text": "Provide the Linux command to inspect listening TCP/UDP sockets.",
            "expected_answer": "ss",
            "accepted_alternatives": ["ss -tulnp"],
            "command_aliases": ["netstat"],
            "exact_syntax_required": False,
            "explanation": "ss replaces netstat for inspecting sockets on modern Linux hosts.",
            "max_marks": "2.00",
        },
    )
    assert wq.status_code == 201
    written_id = wq.json()["id"]

    return {
        "cert_id": az104["id"],
        "domain_id": domain["id"],
        "topic_id": topic["id"],
        "resource_id": resource_id,
        "note_id": note_id,
        "question_id": question_id,
        "written_id": written_id,
    }


def test_global_search_and_answer_key_isolation(client: TestClient) -> None:
    ids = _seed_sample_study_data(client)

    # Search across all entities
    resp = client.get("/api/search", params={"q": "RBAC"})
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] >= 3
    assert data["counts"]["notes"] >= 1
    assert data["counts"]["resources"] >= 1
    assert data["counts"]["topics"] >= 1

    # Question search must NEVER leak answer keys or explanations
    q_resp = client.get("/api/search", params={"q": "ReadOnly lock", "scope": "questions"})
    assert q_resp.status_code == 200
    q_data = q_resp.json()
    assert q_data["counts"]["questions"] == 1
    item = q_data["results"][0]
    assert item["type"] == "question"
    assert "is_correct" not in item
    assert "explanation" not in item
    assert "options" not in item
    assert item["certification_id"] == ids["cert_id"]


def test_enriched_dashboard_weak_topics_revision_and_exam_review(client: TestClient) -> None:
    ids = _seed_sample_study_data(client)

    # Stats include difficulty distribution and domain/topic counts
    stats = client.get("/api/mcq/questions/stats", params={"certification_id": ids["cert_id"]}).json()
    assert stats["total_approved"] == 1
    assert stats["difficulty_distribution"]["brutal"] == 1
    assert stats["domain_counts"][ids["domain_id"]] == 1

    # Start custom exam filtered by topic, answer incorrectly, submit
    start = client.post(
        "/api/mcq/exams/start",
        json={
            "certification_id": ids["cert_id"],
            "question_count": 1,
            "duration_minutes": 15,
            "domain_id": ids["domain_id"],
            "topic_id": ids["topic_id"],
            "exam_mode": "custom",
            "exclude_previously_exposed": True,
        },
    )
    assert start.status_code == 201
    session = start.json()
    assert "Custom Exam" in session["title"]
    sq_id = session["questions"][0]["session_question_id"]

    # Pick wrong option B
    save = client.put(
        f"/api/mcq/exams/{session['session_id']}/answers",
        json={"session_question_id": sq_id, "selected_option_keys": ["B"], "is_flagged": True},
    )
    assert save.status_code == 200

    review = client.post(f"/api/mcq/exams/{session['session_id']}/submit").json()
    assert len(review["summary"]["difficulty_breakdown"]) == 1
    assert review["summary"]["difficulty_breakdown"][0]["difficulty"] == "brutal"
    assert len(review["questions"][0]["source_references"]) == 1
    assert review["questions"][0]["source_references"][0]["source_title"] == "Microsoft Learn Resource Locks"

    # Submit wrong written answer to verify written-unresolved endpoint
    wsub = client.post(
        "/api/written-exam/submit",
        json={"written_question_id": ids["written_id"], "user_answer": "wrongcmd"},
    )
    assert wsub.status_code == 201
    assert wsub.json()["is_correct"] is False

    unresolved_written = client.get("/api/revision/written-unresolved").json()
    assert len(unresolved_written) == 1
    assert unresolved_written[0]["written_question_id"] == ids["written_id"]

    # Weak topics endpoint
    weak = client.get("/api/revision/weak-topics", params={"certification_id": ids["cert_id"]}).json()
    assert len(weak) == 1
    assert weak[0]["topic_id"] == ids["topic_id"]
    assert weak[0]["accuracy_pct"] == 0.0
    assert weak[0]["unresolved_incorrect_count"] == 1

    # Start Mode A revision session and inspect /api/revision/sessions
    rev_start = client.post(
        "/api/revision/exams/start",
        json={
            "certification_id": ids["cert_id"],
            "revision_mode": "mode_a_original_errors",
            "only_unresolved": True,
            "question_count": 5,
            "duration_minutes": 10,
        },
    )
    assert rev_start.status_code == 201
    rev_sessions = client.get("/api/revision/sessions").json()
    assert len(rev_sessions) == 1
    assert rev_sessions[0]["revision_mode"] == "mode_a_original_errors"

    # Enriched dashboard
    dash = client.get("/api/dashboard").json()
    assert dash["total_questions_attempted"] >= 2
    assert dash["topics_needing_revision_count"] >= 1
    assert len(dash["recent_activity"]) >= 3
    az104_card = next(c for c in dash["certifications"] if c["code"] == "AZ-104")
    assert az104_card["exam_attempts_count"] == 1
    assert az104_card["average_score"] == 0.0
    assert az104_card["domains_covered_count"] == 1


def test_ai_config_hides_secrets_and_model_select_validates_ollama(client: TestClient) -> None:
    cfg = client.get("/api/ai/config")
    assert cfg.status_code == 200
    body = cfg.json()
    assert "db_password" not in body
    assert "database_url" not in body
    assert body["auto_download_enabled"] is False
    assert body["ollama_model"] == "qwen3:4b"

    # With Ollama pointed at unreachable test port 19999, selecting a model must return 503
    sel = client.patch("/api/ai/model", json={"model": "qwen3:8b"})
    assert sel.status_code == 503
    assert sel.json()["error"]["code"] == "OLLAMA_NOT_RUNNING"
