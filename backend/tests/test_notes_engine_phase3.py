"""Comprehensive Phase 3 tests: PDF, DOCX, TXT, MD, URL/SSRF, chunks, grounding, editing, bookmarks, knowledge bundle."""

from __future__ import annotations

import io
import zipfile
from typing import Any
from unittest.mock import MagicMock, patch
from uuid import UUID

import httpx
import pytest
from app.ai.ollama_client import OllamaClient
from app.core.config import Settings
from app.core.exceptions import AppError
from app.models.resources import NoteBookmark, NoteRevisionRecord, NoteSource
from app.notes_engine.document_loader import validate_public_url
from app.notes_engine.notes_generator import generate_grounded_note, regenerate_note_sections
from app.notes_engine.notes_validator import (
    CANONICAL_NOTE_SECTIONS,
    GeneratedNoteSectionDraft,
    GeneratedSectionBatchPayload,
    SourceAnalysisPayload,
    validate_and_filter_generated_sections,
)
from fastapi.testclient import TestClient
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session


def _make_valid_pdf_bytes(page_texts: list[str]) -> bytes:
    """Create a real multi-page PDF document with readable Helvetica text streams."""
    objects: list[bytes] = []

    def add_obj(body: bytes) -> int:
        objects.append(body)
        return len(objects)

    catalog_id = add_obj(b"")  # placeholder 1
    pages_id = add_obj(b"")  # placeholder 2
    font_id = add_obj(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")

    page_obj_ids: list[int] = []
    for text in page_texts:
        escaped_lines = [
            line.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
            for line in text.splitlines()
        ]
        stream_cmds = ["BT", "/F1 12 Tf", "50 750 Td", "16 TL"]
        for idx, line in enumerate(escaped_lines):
            if idx == 0:
                stream_cmds.append(f"({line}) Tj")
            else:
                stream_cmds.append(f"T* ({line}) Tj")
        stream_cmds.append("ET")
        stream_bytes = "\n".join(stream_cmds).encode("latin-1")
        content_id = add_obj(
            f"<< /Length {len(stream_bytes)} >>\nstream\n".encode("ascii")
            + stream_bytes
            + b"\nendstream"
        )
        page_id = add_obj(
            f"<< /Type /Page /Parent {pages_id} 0 R /MediaBox [0 0 612 792] "
            f"/Resources << /Font << /F1 {font_id} 0 R >> >> /Contents {content_id} 0 R >>".encode(
                "ascii"
            )
        )
        page_obj_ids.append(page_id)

    kids = " ".join(f"{pid} 0 R" for pid in page_obj_ids)
    objects[pages_id - 1] = f"<< /Type /Pages /Kids [{kids}] /Count {len(page_obj_ids)} >>".encode(
        "ascii"
    )
    objects[catalog_id - 1] = f"<< /Type /Catalog /Pages {pages_id} 0 R >>".encode("ascii")

    out = bytearray(b"%PDF-1.4\n")
    offsets: list[int] = [0]
    for idx, obj in enumerate(objects, start=1):
        offsets.append(len(out))
        out.extend(f"{idx} 0 obj\n".encode("ascii"))
        out.extend(obj)
        out.extend(b"\nendobj\n")

    xref_pos = len(out)
    out.extend(f"xref\n0 {len(objects) + 1}\n".encode("ascii"))
    out.extend(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        out.extend(f"{off:010d} 00000 n \n".encode("ascii"))
    out.extend(
        f"trailer\n<< /Size {len(objects) + 1} /Root {catalog_id} 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode(
            "ascii"
        )
    )
    return bytes(out)


def _make_valid_docx_bytes() -> bytes:
    """Create a real OOXML .docx file with headings, paragraphs, code font, page break, and a table."""
    doc_xml = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p>
      <w:pPr><w:pStyle w:val="Heading1"/></w:pPr>
      <w:r><w:t>Azure Virtual Network Peering</w:t></w:r>
    </w:p>
    <w:p>
      <w:r><w:t>VNet peering connects two Azure virtual networks seamlessly over the Microsoft backbone network with low latency and high bandwidth.</w:t></w:r>
    </w:p>
    <w:p>
      <w:r><w:rPr><w:rFonts w:ascii="Consolas"/></w:rPr><w:t>az network vnet peering create --name hub-to-spoke --resource-group rg-net --vnet-name vnet-hub --remote-vnet vnet-spoke --allow-vnet-access</w:t></w:r>
    </w:p>
    <w:tbl>
      <w:tr>
        <w:tc><w:p><w:r><w:t>Feature</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>VNet Peering</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>VPN Gateway</w:t></w:r></w:p></w:tc>
      </w:tr>
      <w:tr>
        <w:tc><w:p><w:r><w:t>Transitivity</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Non-transitive</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Transitive via BGP</w:t></w:r></w:p></w:tc>
      </w:tr>
    </w:tbl>
    <w:p>
      <w:r><w:br w:type="page"/></w:r>
      <w:pPr><w:pStyle w:val="Heading2"/></w:pPr>
      <w:r><w:t>Gateway Transit and UDR Rules</w:t></w:r>
    </w:p>
    <w:p>
      <w:r><w:t>Enable Allow Gateway Transit on the hub peering and Use Remote Gateways on the spoke peering.</w:t></w:r>
    </w:p>
  </w:body>
</w:document>"""
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("word/document.xml", doc_xml)
    return buf.getvalue()


class SequenceStubOllama(OllamaClient):
    """Deterministic local double for verifying sequential batch persistence & DB orchestration."""

    def __init__(self, responses: list[BaseModel]) -> None:
        super().__init__(Settings(app_env="testing", ollama_model="qwen3:4b"))
        self._responses = list(responses)

    def generate_structured(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        response_model: type[Any],
        temperature: float | None = None,
        model: str | None = None,
        max_tokens: int | None = None,
    ) -> Any:
        item = self._responses.pop(0)
        return response_model.model_validate(item.model_dump())


def test_pdf_docx_txt_md_extraction_duplicate_and_batch_upload(client: TestClient) -> None:
    cert = client.get("/api/certifications/AZ-104").json()
    cert_id = cert["id"]
    domain_id = cert["domains"][3]["id"]  # Virtual networking

    # 1. PDF upload with 2 real pages -> page numbers preserved on chunks
    pdf_bytes = _make_valid_pdf_bytes(
        [
            "1. Azure DNS Zones\nPrivate DNS zones resolve custom hostnames inside VNets.\naz network private-dns zone create -g rg-dns -n privatelink.blob.core.windows.net",
            "2. DNS Auto Registration\nVirtual network links enable automatic VM hostname registration in private DNS zones.",
        ]
    )
    pdf_resp = client.post(
        "/api/resources/upload",
        files={"file": ("az104_dns.pdf", pdf_bytes, "application/pdf")},
        data={
            "certification_id": cert_id,
            "domain_id": domain_id,
            "title": "AZ-104 Private DNS Guide",
            "description": "Official DNS study guide excerpt",
            "resource_type": "pdf",
        },
    )
    assert pdf_resp.status_code == 201, pdf_resp.text
    pdf_res = pdf_resp.json()
    assert pdf_res["resource_type"] == "pdf"
    assert pdf_res["processing_status"] == "completed"
    assert pdf_res["files"][0]["page_count"] == 2
    assert pdf_res["chunk_count"] >= 2

    pdf_chunks = client.get(f"/api/resources/{pdf_res['id']}/chunks").json()
    pages_seen = {c["page_number"] for c in pdf_chunks}
    assert 1 in pages_seen and 2 in pages_seen
    assert all(c["chunk_checksum"] and c["section_heading"] for c in pdf_chunks)

    # Duplicate PDF checksum MUST be rejected (409)
    dup_pdf = client.post(
        "/api/resources/upload",
        files={"file": ("az104_dns_copy.pdf", pdf_bytes, "application/pdf")},
        data={"certification_id": cert_id, "resource_type": "pdf"},
    )
    assert dup_pdf.status_code == 409

    # 2. DOCX upload -> headings, Consolas command block, table, and 2 pages preserved
    docx_bytes = _make_valid_docx_bytes()
    docx_resp = client.post(
        "/api/resources/upload",
        files={
            "file": (
                "vnet_peering.docx",
                docx_bytes,
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
        data={"certification_id": cert_id, "domain_id": domain_id, "resource_type": "docx"},
    )
    assert docx_resp.status_code == 201, docx_resp.text
    docx_res = docx_resp.json()
    assert docx_res["resource_type"] == "docx"
    assert docx_res["files"][0]["page_count"] == 2
    assert "Azure Virtual Network Peering" in docx_res["extracted_headings"]
    docx_chunks = client.get(f"/api/resources/{docx_res['id']}/chunks").json()
    combined_docx = "\n".join(c["content_text"] for c in docx_chunks)
    assert "| Feature | VNet Peering | VPN Gateway |" in combined_docx
    assert "az network vnet peering create" in combined_docx

    # 3. Multi-file batch upload: TXT + MD + duplicate DOCX + unsupported .pptx
    txt_bytes = b"Azure Policy evaluates ARM control-plane compliance using built-in and custom JSON definitions."
    md_bytes = (
        b"# Azure Resource Locks\n\n"
        b"ReadOnly locks block `listKeys` POST operations.\n\n"
        b"```bash\naz lock create --name LockRG --lock-type CanNotDelete --resource-group rg-prod\n```\n"
    )
    batch_resp = client.post(
        "/api/resources/upload-batch",
        files=[
            ("files", ("policy_notes.txt", txt_bytes, "text/plain")),
            ("files", ("locks.md", md_bytes, "text/markdown")),
            ("files", ("vnet_peering_dup.docx", docx_bytes, "application/octet-stream")),
            ("files", ("slides.pptx", b"unsupported binary", "application/octet-stream")),
        ],
        data={"certification_id": cert_id, "domain_id": domain_id},
    )
    assert batch_resp.status_code == 201, batch_resp.text
    batch = batch_resp.json()
    assert len(batch["uploaded"]) == 2
    assert {r["resource_type"] for r in batch["uploaded"]} == {"text", "markdown"}
    assert len(batch["duplicates"]) == 1
    assert len(batch["failed"]) == 1
    assert batch["failed"][0]["code"] == "UNSUPPORTED_FILE_TYPE"

    # 4. Inspect resource detail, processing status, process endpoint, and delete
    detail = client.get(f"/api/resources/{docx_res['id']}").json()
    assert detail["id"] == docx_res["id"]
    status_data = client.get(f"/api/resources/{docx_res['id']}/status").json()
    assert status_data["processing_status"] == "completed"
    assert len(status_data["jobs"]) >= 1

    reproc = client.post(f"/api/resources/{docx_res['id']}/process")
    assert reproc.status_code == 200
    assert len(client.get(f"/api/resources/{docx_res['id']}/status").json()["jobs"]) >= 2

    del_resp = client.delete(f"/api/resources/{pdf_res['id']}")
    assert del_resp.status_code == 200
    assert client.get(f"/api/resources/{pdf_res['id']}").status_code == 404


def test_controlled_url_ssrf_protection_and_html_ingestion(client: TestClient) -> None:
    # Private / local / cloud-metadata destinations MUST be blocked
    for unsafe in (
        "http://localhost:11434/api/tags",
        "http://127.0.0.1:8000/api/health",
        "http://169.254.169.254/latest/meta-data/",
        "http://10.0.0.5/internal",
        "http://192.168.1.1/admin",
        "ftp://learn.microsoft.com/file.txt",
    ):
        with pytest.raises(AppError) as err:
            validate_public_url(unsafe)
        assert err.value.code in ("UNSAFE_URL_BLOCKED", "INVALID_URL")

    # Controlled public Microsoft Learn retrieval (mocking DNS + HTTP response for offline CI safety)
    sample_html = """
    <html><head><title>Azure Key Vault Overview | Microsoft Learn</title></head>
    <body><main>
      <h1>Azure Key Vault Overview</h1>
      <p>Azure Key Vault securely stores secrets, cryptographic keys, and TLS certificates.</p>
      <h2>CLI Commands</h2>
      <pre><code class="lang-bash">az keyvault secret set --vault-name kv-prod --name dbpass --value secret</code></pre>
      <table><tr><th>Tier</th><th>HSM Backing</th></tr><tr><td>Standard</td><td>Software</td></tr><tr><td>Premium</td><td>FIPS 140-2 HSM</td></tr></table>
    </main></body></html>
    """
    fake_resp = MagicMock(spec=httpx.Response)
    fake_resp.status_code = 200
    fake_resp.content = sample_html.encode("utf-8")
    fake_resp.text = sample_html
    fake_resp.headers = {"content-type": "text/html; charset=utf-8"}

    cert = client.get("/api/certifications/AZ-104").json()
    with (
        patch(
            "app.notes_engine.document_loader.socket.getaddrinfo",
            return_value=[(2, 1, 6, "", ("20.112.250.133", 443))],
        ),
        patch("httpx.Client.get", return_value=fake_resp),
    ):
        resp = client.post(
            "/api/resources/url",
            json={
                "url": "https://learn.microsoft.com/en-us/azure/key-vault/general/overview",
                "certification_id": cert["id"],
                "description": "Official Microsoft Learn Key Vault docs",
            },
        )
    assert resp.status_code == 201, resp.text
    res = resp.json()
    assert res["resource_type"] == "microsoft_learn"
    assert res["sources"][0]["source_priority"] == "microsoft_learn"
    assert res["retrieved_at"] is not None
    assert "Azure Key Vault Overview" in res["extracted_headings"]


def test_notes_validator_sequential_generation_regeneration_editing_bookmarks_and_knowledge_bundle(
    client: TestClient,
    db_session: Session,
) -> None:
    assert len(CANONICAL_NOTE_SECTIONS) == 20

    # Validator drops shallow/empty placeholder sections & enforces grounding consistency
    filtered = validate_and_filter_generated_sections(
        [
            GeneratedNoteSectionDraft(
                section_key="introduction",
                heading="Introduction",
                content_markdown="Azure RBAC provides fine-grained control plane access management across scopes.",
                grounding_type="directly_supported",
                is_source_supported=True,
                cited_chunk_refs=["C1"],
            ),
            GeneratedNoteSectionDraft(
                section_key="powershell_commands",
                heading="PowerShell Commands",
                content_markdown="Not mentioned in the source material.",
                grounding_type="needs_verification",
                is_source_supported=False,
            ),
        ],
        has_user_sources=True,
    )
    assert len(filtered) == 1
    assert filtered[0].section_key == "introduction"

    # Update domain mapping verification metadata & add subtopic
    cert = client.get("/api/certifications/AZ-104").json()
    cert_id = UUID(cert["id"])
    domain = cert["domains"][0]
    topic = domain["topics"][0]

    dom_patch = client.patch(
        f"/api/certifications/domains/{domain['id']}",
        json={"mark_verified": True, "source_url": cert["official_study_guide_url"]},
    )
    assert dom_patch.status_code == 200
    assert dom_patch.json()["last_verified_at"] is not None

    sub_resp = client.post(
        "/api/certifications/subtopics",
        json={
            "topic_id": topic["id"],
            "slug": "rbac-deny-assignments",
            "name": "RBAC & Deny Assignments",
            "objective_summary": "Evaluate role assignment scopes and explicit Deny rules.",
        },
    )
    assert sub_resp.status_code == 201
    subtopic_id = UUID(sub_resp.json()["id"])

    # Ingest a real grounded DOCX source for AZ-104
    docx_resp = client.post(
        "/api/resources/upload",
        files={
            "file": (
                "vnet_peering_notes.docx",
                _make_valid_docx_bytes(),
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
        data={"certification_id": str(cert_id), "domain_id": domain["id"], "resource_type": "docx"},
    )
    assert docx_resp.status_code == 201

    # Sequential generation: 1 analysis call + 2 incremental section batch calls (3 + 1 sections)
    stub = SequenceStubOllama(
        [
            SourceAnalysisPayload(
                title="Azure VNet Peering & Gateway Transit",
                summary="Comprehensive AZ-104 guide on non-transitive VNet peering, gateway transit, and CLI configuration.",
                key_concepts=["VNet Peering", "Non-transitivity", "Gateway Transit"],
                supported_section_keys=[
                    "introduction",
                    "azure_cli_commands",
                    "differences_from_related_services",
                    "exam_key_points",
                ],
                missing_information=[
                    "Service chaining with Azure Firewall UDRs is not covered in depth."
                ],
            ),
            GeneratedSectionBatchPayload(
                sections=[
                    GeneratedNoteSectionDraft(
                        section_key="introduction",
                        heading="Introduction",
                        content_markdown="Think of VNet peering like a private high-speed bridge directly joining two Azure virtual networks over Microsoft's private backbone.",
                        grounding_type="directly_supported",
                        is_source_supported=True,
                        cited_chunk_refs=["C1"],
                    ),
                ]
            ),
            GeneratedSectionBatchPayload(
                sections=[
                    GeneratedNoteSectionDraft(
                        section_key="azure_cli_commands",
                        heading="Azure CLI Commands",
                        content_markdown="```bash\naz network vnet peering create --name hub-to-spoke --resource-group rg-net --vnet-name vnet-hub --remote-vnet vnet-spoke --allow-vnet-access\n```",
                        grounding_type="directly_supported",
                        is_source_supported=True,
                        cited_chunk_refs=["C1"],
                    ),
                ]
            ),
            GeneratedSectionBatchPayload(
                sections=[
                    GeneratedNoteSectionDraft(
                        section_key="differences_from_related_services",
                        heading="Differences from Related Services",
                        content_markdown="| Feature | VNet Peering | VPN Gateway |\n| --- | --- | --- |\n| Transitivity | Non-transitive | Transitive via BGP |",
                        grounding_type="directly_supported",
                        is_source_supported=True,
                        cited_chunk_refs=["C1"],
                    ),
                ]
            ),
            GeneratedSectionBatchPayload(
                sections=[
                    GeneratedNoteSectionDraft(
                        section_key="exam_key_points",
                        heading="Exam-Focused Important Points",
                        content_markdown="- Peering is strictly non-transitive unless you configure Gateway Transit or an NVA with UDRs.\n- Enable Allow Gateway Transit on the hub and Use Remote Gateways on the spoke.",
                        grounding_type="directly_supported",
                        is_source_supported=True,
                        cited_chunk_refs=["C2"],
                        missing_info_notes="Hub NVA IP forwarding prerequisites should be verified separately.",
                    )
                ]
            ),
        ]
    )

    note = generate_grounded_note(
        db_session,
        certification_id=cert_id,
        domain_id=UUID(domain["id"]),
        topic_id=UUID(topic["id"]),
        subtopic_id=subtopic_id,
        topic_title="Azure VNet Peering & Gateway Transit",
        ai_client=stub,
    )
    assert len(note.sections) == 4
    assert len(note.note_sources) >= 2
    assert any(src.page_number is not None for src in note.note_sources)

    # Selective section regeneration updates ONLY exam_key_points while preserving other 3 sections
    regen_stub = SequenceStubOllama(
        [
            GeneratedSectionBatchPayload(
                sections=[
                    GeneratedNoteSectionDraft(
                        section_key="exam_key_points",
                        heading="Exam-Focused Important Points",
                        content_markdown="- Updated exam point: VNet peering requires non-overlapping CIDR ranges and bidirectional peering resources.",
                        grounding_type="additional_explanation",
                        is_source_supported=False,
                        source_notes="Expanded with CIDR overlap rule for AZ-104 exam readiness.",
                    )
                ]
            )
        ]
    )
    updated_note = regenerate_note_sections(
        db_session,
        note_id=note.id,
        section_keys=["exam_key_points"],
        ai_client=regen_stub,
    )
    assert len(updated_note.sections) == 4
    exam_sec = next(s for s in updated_note.sections if s.section_key == "exam_key_points")
    assert "non-overlapping CIDR ranges" in exam_sec.content_markdown
    assert exam_sec.grounding_type == "additional_explanation"

    # Full-text section search finds content inside section markdown
    search_res = client.get(f"/api/notes?certification_id={cert_id}&q=CIDR").json()
    assert len(search_res) == 1 and search_res[0]["id"] == str(note.id)

    # PUT edit, POST bookmark, POST revision-status -> verify normalized tables populated
    put_res = client.put(
        f"/api/notes/{note.id}",
        json={"summary": "Updated summary after manual review."},
    )
    assert put_res.status_code == 200
    assert put_res.json()["summary"] == "Updated summary after manual review."

    bm_res = client.post(
        f"/api/notes/{note.id}/bookmark",
        json={"is_bookmarked": True, "bookmark_note": "Review before AZ-104 mock exam"},
    )
    assert bm_res.status_code == 200
    assert bm_res.json()["is_bookmarked"] is True
    assert bm_res.json()["bookmark_note"] == "Review before AZ-104 mock exam"
    assert (
        db_session.scalars(select(NoteBookmark).where(NoteBookmark.note_id == note.id)).first()
        is not None
    )

    rev_res = client.post(
        f"/api/notes/{note.id}/revision-status",
        json={"revision_status": "understood", "notes_memo": "Mastered peering rules"},
    )
    assert rev_res.status_code == 200
    assert rev_res.json()["revision_status"] == "understood"
    assert rev_res.json()["revision_count"] >= 1
    db_session.expire_all()
    rev_row = db_session.scalars(
        select(NoteRevisionRecord).where(NoteRevisionRecord.note_id == note.id)
    ).first()
    assert rev_row is not None and rev_row.status == "understood"

    # Normalized NoteSource table populated
    assert (
        db_session.scalars(select(NoteSource).where(NoteSource.note_id == note.id)).first()
        is not None
    )

    # Reusable MCQ Engine Knowledge Bundle API
    bundle_resp = client.get(f"/api/notes/knowledge/bundle?certification_id={cert_id}")
    assert bundle_resp.status_code == 200
    bundle = bundle_resp.json()
    assert bundle["certification"]["code"] == "AZ-104"
    assert len(bundle["notes"]) >= 1
    assert len(bundle["source_chunks"]) >= 1
    assert any("az network vnet peering create" in c for c in bundle["technical_commands"])
    assert len(bundle["important_differences"]) >= 1
    assert len(bundle["exam_focused_concepts"]) >= 1

    # Delete note cleanly
    del_note = client.delete(f"/api/notes/{note.id}")
    assert del_note.status_code == 200
    assert client.get(f"/api/notes/{note.id}").status_code == 404
