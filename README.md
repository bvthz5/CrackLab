<div align="center">

<a href="https://github.com/bvthz5/CrackLab">
  <img src="docs/assets/cracklab-banner.svg" alt="CrackLab — Local-First AI Azure Certification and Examination Platform" width="100%" />
</a>

<br />

<h3>Local-First AI Azure Certification &amp; Examination Platform</h3>

<p>
  <strong>Grounded Study Notes</strong> &middot; <strong>Brutal MCQ Simulations</strong> &middot; <strong>Written Command &amp; Rubric Grading</strong><br />
  Built for <strong>AZ-900</strong>, <strong>AZ-104</strong>, and <strong>AZ-400</strong> &mdash; running 100% locally on PostgreSQL &amp; Ollama with zero cloud API keys.
</p>

<p>
  <img src="https://img.shields.io/badge/Next.js-15.2-0f172a?style=for-the-badge&logo=next.js&logoColor=white" alt="Next.js 15" />
  <img src="https://img.shields.io/badge/React-19-0284c7?style=for-the-badge&logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.7-0078d4?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript 5.7" />
  <img src="https://img.shields.io/badge/FastAPI-0.115+-009688?style=for-the-badge&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/PostgreSQL-33_Tables-336791?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/Ollama-qwen3:4b-10b981?style=for-the-badge&logo=ollama&logoColor=white" alt="Ollama qwen3:4b" />
</p>

<p>
  <img src="https://img.shields.io/badge/Python-3.12+-3776ab?style=flat-square&logo=python&logoColor=white" alt="Python 3.12+" />
  <img src="https://img.shields.io/badge/Node.js-22+-339933?style=flat-square&logo=node.js&logoColor=white" alt="Node.js 22+" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-v4-38bdf8?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/Certifications-AZ--900_%7C_AZ--104_%7C_AZ--400-0078d4?style=flat-square" alt="Azure Certifications" />
  <img src="https://img.shields.io/badge/Privacy-100%25_Local--First-059669?style=flat-square" alt="100% Local-First" />
</p>

<p>
  <a href="#overview">Overview</a> &bull;
  <a href="#core-modules">Modules</a> &bull;
  <a href="#supported-certifications">Certifications</a> &bull;
  <a href="#system-architecture">Architecture</a> &bull;
  <a href="#quick-start">Quick Start</a> &bull;
  <a href="#api-reference">API Reference</a> &bull;
  <a href="#database-schema">Database</a> &bull;
  <a href="#security-and-reliability">Security</a>
</p>

</div>

---

## Overview

**CrackLab** is an engineering-grade, local-first AI study and examination platform purpose-built for mastering Microsoft Azure certifications (**AZ-900**, **AZ-104**, and **AZ-400**). Every workflow &mdash; document ingestion, source-grounded note synthesis, quality-controlled MCQ generation, timed exam execution, persistent error tracking, and written command evaluation &mdash; executes locally against your own **PostgreSQL** database and loopback **Ollama** instance.

> [!IMPORTANT]
> **Strict Local-First Contract**
> - **Zero external LLM API keys** &mdash; inference stays strictly on `localhost:11434`.
> - **Zero silent downloads** &mdash; CrackLab never auto-pulls Ollama models behind the scenes.
> - **Zero fabricated fallbacks** &mdash; if Ollama or the configured model is offline, AI endpoints fail explicitly with actionable diagnostics instead of mocking results.

---

## Core Modules

CrackLab is intentionally organized around **three focused product modules**, supported by a real-time **Dashboard** (`/`) and an interactive **Local AI Workbench** (`/ai-test`).

<table>
  <tr>
    <td width="33.3%" valign="top">
      <h3>1. Notes Engine</h3>
      <p><code>/notes</code></p>
      <p>Transform raw Azure study sources into structured, auditable engineering notes.</p>
      <ul>
        <li><strong>Multi-format ingestion:</strong> Single or batch uploads for <code>.pdf</code>, <code>.docx</code>, <code>.txt</code>, and <code>.md</code>, plus pasted text and SSRF-safe URL fetching.</li>
        <li><strong>Microsoft Learn priority:</strong> Automatically classifies official study guides and Azure docs with provenance tracking.</li>
        <li><strong>20 canonical sections:</strong> Synthesizes notes into a strict technical taxonomy with 4-tier grounding labels.</li>
        <li><strong>Study workflow:</strong> Full-text search, bookmarks, revision status tracking, section-level regeneration, and a reusable knowledge bundle API.</li>
      </ul>
    </td>
    <td width="33.3%" valign="top">
      <h3>2. MCQ Lab</h3>
      <p><code>/mcq-lab</code></p>
      <p>Train against exam-grade questions with strict integrity and targeted error recovery.</p>
      <ul>
        <li><strong>Template &amp; AI generation:</strong> Analyze exam templates and generate <code>foundation</code> through <code>brutal</code> MCQs across 7 question formats.</li>
        <li><strong>QC &amp; deduplication:</strong> Automated quality validation plus SHA-256 hashing and unigram/bigram cosine similarity filtering (default threshold <code>0.72</code>).</li>
        <li><strong>Answer-key isolation:</strong> Active exam endpoints strip correct keys, explanations, and hints until submission.</li>
        <li><strong>Error Review &amp; Revision:</strong> Persistent mistake log launching <strong>Mode A</strong> (original errors) or <strong>Mode B</strong> (fresh AI scenarios).</li>
      </ul>
    </td>
    <td width="33.3%" valign="top">
      <h3>3. Written Exam Lab</h3>
      <p><code>/written-exam</code></p>
      <p>Test real operational fluency beyond multiple choice with hybrid grading.</p>
      <ul>
        <li><strong>Practical formats:</strong> One-word recalls, exact CLI/Linux/Docker/Azure CLI/PowerShell commands, definitions, troubleshooting, and scenario explanations.</li>
        <li><strong>Deterministic grading first:</strong> Instant matching on normalized text, exact syntax, accepted alternatives, command aliases, and base commands with flags.</li>
        <li><strong>Local AI rubric grader:</strong> Descriptive answers receive itemized rubric scores, missing points, incorrect statements, and concrete improvement tips.</li>
      </ul>
    </td>
  </tr>
</table>

<details>
<summary><strong>Explore the 20 Canonical Note Sections &amp; Grounding Taxonomy</strong></summary>

Every generated study note is validated against CrackLab's canonical 20-section taxonomy, automatically skipping shallow placeholders and tagging each section with its grounding tier (`directly_supported`, `additional_explanation`, `inference`, or `needs_verification`):

| # | Section Key | Heading | # | Section Key | Heading |
| :-: | :--- | :--- | :-: | :--- | :--- |
| 01 | `introduction` | Introduction | 11 | `azure_cli_commands` | Azure CLI Commands |
| 02 | `definition` | Definition | 12 | `powershell_commands` | PowerShell Commands |
| 03 | `purpose` | Purpose | 13 | `configuration_examples` | Configuration Examples |
| 04 | `why_needed` | Why It Is Needed | 14 | `advantages_and_limitations` | Advantages and Limitations |
| 05 | `how_it_works` | How It Works | 15 | `differences_from_related_services` | Differences from Related Services |
| 06 | `architecture` | Architecture | 16 | `common_mistakes` | Common Mistakes |
| 07 | `components` | Components | 17 | `troubleshooting` | Troubleshooting |
| 08 | `important_features` | Important Features | 18 | `security_considerations` | Security Considerations |
| 09 | `step_by_step_workflow` | Step-by-Step Workflow | 19 | `exam_key_points` | Exam-Focused Important Points |
| 10 | `practical_examples` | Practical Examples | 20 | `quick_revision_summary` | Quick Revision Summary |

</details>

<details>
<summary><strong>Dashboard &amp; Local AI Workbench Capabilities</strong></summary>

- **Dashboard (`/`)** &mdash; Tracks completed exams, average practice score, unresolved incorrect questions, revision progress, weak topics, recent exam history, and per-certification inventory counts (`Sources`, `Notes`, `MCQs`, `Written`).
- **Local AI Workbench (`/ai-test`)** &mdash; Live hardware profiling (OS, CPU threads, RAM, disk, recommended Qwen3 size), installed vs. loaded Ollama model telemetry (CPU/GPU split), connection smoke tests, SSE token streaming, and 7 interactive task modes: `text`, `json`, `explain_concept`, `summarize_resource`, `generate_mcq`, `generate_written`, and `evaluate_answer`.

</details>

---

## Supported Certifications

CrackLab idempotently seeds official exam catalogs, weighted domains, topics, and default brutal simulation templates on startup &mdash; and exposes full CRUD endpoints to keep domains/topics aligned as Microsoft exam skills evolve.

| Code | Certification | Level | Default Timer | Seeded Domains | Supported MCQ Formats | Status |
| :--- | :--- | :--- | :---: | :---: | :--- | :--- |
| **AZ-900** | Azure Fundamentals | Fundamentals | 45 min | 3 domains | `single_choice`, `multiple_choice`, `scenario`, `matching` | Active |
| **AZ-104** | Azure Administrator Associate | Associate | 100 min | 5 domains | All 7 formats (+ `case_study`, `ordering`, `build_list`) | Active |
| **AZ-400** | Azure DevOps Engineer Expert | Expert | 120 min | 5 domains | All 7 formats (+ `case_study`, `ordering`, `build_list`) | Retiring Feb 1, 2027 &rarr; **AZ-401** |

<details>
<summary><strong>View Seeded Exam Domains &amp; Official Weight Ranges</strong></summary>

| Certification | Domain Code | Domain Name | Weight |
| :--- | :--- | :--- | :---: |
| **AZ-900** | `AZ900-D1` | Describe cloud concepts | 25–30% |
| **AZ-900** | `AZ900-D2` | Describe Azure architecture and services | 35–40% |
| **AZ-900** | `AZ900-D3` | Describe Azure management and governance | 30–35% |
| **AZ-104** | `AZ104-D1` | Manage Azure identities and governance | 20–25% |
| **AZ-104** | `AZ104-D2` | Implement and manage storage | 15–20% |
| **AZ-104** | `AZ104-D3` | Deploy and manage Azure compute resources | 20–25% |
| **AZ-104** | `AZ104-D4` | Implement and manage virtual networking | 15–20% |
| **AZ-104** | `AZ104-D5` | Monitor and maintain Azure resources | 10–15% |
| **AZ-400** | `AZ400-D1` | Design and implement processes and communications | 10–15% |
| **AZ-400** | `AZ400-D2` | Design and implement a source control strategy | 10–15% |
| **AZ-400** | `AZ400-D3` | Design and implement build and release pipelines | 50–55% |
| **AZ-400** | `AZ400-D4` | Develop a security and compliance plan | 10–15% |
| **AZ-400** | `AZ400-D5` | Implement an instrumentation strategy | 5–10% |

</details>

---

## System Architecture

```mermaid
flowchart TB
    subgraph Client["Frontend — Next.js 15 App Router (localhost:3000)"]
        UI_Dash["Dashboard (/)"]
        UI_Notes["Notes Engine (/notes)"]
        UI_MCQ["MCQ Lab (/mcq-lab)"]
        UI_Written["Written Exam Lab (/written-exam)"]
        UI_AI["AI Workbench (/ai-test)"]
    end

    subgraph API["Backend Modular Monolith — FastAPI (127.0.0.1:8000/api)"]
        Router["REST & SSE API Layer (9 Route Groups · 56 Endpoints)"]
        NotesEng["Notes Engine<br/>PDF / DOCX / MD / URL Loader<br/>Chunker & Grounding Validator"]
        ExamEng["Exam & Revision Engine<br/>MCQ Generator, QC Gate<br/>Cosine Deduplicator & Timer Runner"]
        WrittenEng["Written Evaluator<br/>Deterministic Matcher<br/>Local AI Rubric Grader"]
        AISvc["Local AI Service<br/>Model Manager, Hardware Profiler<br/>JSON Validator & SSE Streamer"]
    end

    subgraph Storage["Local Data Layer"]
        PG[("PostgreSQL · cracklab<br/>33 Alembic-Managed Tables")]
        FS["Local Uploads Store<br/>backend/uploads/"]
    end

    subgraph Inference["Local AI Runtime — Loopback Only"]
        Ollama["Ollama Server<br/>http://localhost:11434<br/>qwen3:4b (default)"]
    end

    Client -->|"HTTP / JSON & SSE"| Router
    Router --> NotesEng & ExamEng & WrittenEng & AISvc
    NotesEng --> PG & FS
    ExamEng --> PG
    WrittenEng --> PG
    NotesEng & ExamEng & WrittenEng --> AISvc
    AISvc -->|"Loopback HTTP only · No auto-pull"| Ollama
```

---

## Tech Stack

| Layer | Technologies | Highlights |
| :--- | :--- | :--- |
| **Frontend** | Next.js `15.2`, React `19`, TypeScript `5.7`, Tailwind CSS `v4` | App Router with Turbopack, TanStack Query `v5`, React Hook Form + Zod, Lucide icons, standalone build output |
| **Backend** | FastAPI `0.115+`, Uvicorn, SQLAlchemy `2.0`, Pydantic `v2` | Modular monolith, structured JSON logging, automatic DB bootstrap & schema verification on startup |
| **Database** | PostgreSQL, Alembic `1.14+`, psycopg `3` | 33 relational tables across 6 domains, idempotent catalog seeding, non-destructive restart behavior |
| **Document Processing** | `pypdf`, `beautifulsoup4`, custom DOCX/Markdown extractors | Heading-aware chunking, SHA-256 deduplication, SSRF-protected URL retrieval |
| **Local AI** | Ollama (`qwen3:4b` default), `httpx` | Loopback-only guard, hardware-aware model sizing, structured JSON validation/repair, SSE streaming |
| **Quality & Testing** | `pytest`, `ruff`, ESLint `9`, TypeScript `tsc`, Vitest | Isolated Alembic-migrated test databases, API contract & AI integration tests |

---

## Quick Start

### Prerequisites

- **Python** `3.12+`
- **Node.js** `22.0+` and `npm`
- **PostgreSQL** `16+` or `18` running locally (e.g., Windows service `postgresql-x64-18`)
- **Ollama** installed locally ([ollama.com/download](https://ollama.com/download))

### 1. Clone and Configure Environment

```powershell
git clone https://github.com/bvthz5/CrackLab.git
cd CrackLab
Copy-Item .env.example .env   # Linux / macOS: cp .env.example .env
```

Edit `.env` with your local PostgreSQL password and preferences (see [Environment Configuration](#environment-configuration)).

### 2. Pull a Local Qwen3 Model Manually

CrackLab **never downloads models automatically**. Choose the model tier that fits your hardware:

| System RAM | Recommended Model | Approx. Size | Notes |
| :---: | :--- | :---: | :--- |
| **< 12 GB** | `qwen3:1.7b` | ~1.4 GB | Fast lightweight fallback for constrained machines |
| **12–27 GB** *(default)* | `qwen3:4b` | ~2.5 GB | Balanced default for 16 GB RAM CPU (`num_ctx=4096`, `num_parallel=1`) |
| **28+ GB** | `qwen3:8b` | ~5.2 GB | Higher reasoning depth; set `OLLAMA_MODEL=qwen3:8b` in `.env` |
| **High-RAM / GPU** | `qwen3:14b` | ~9.3 GB | Maximum local quality when ample VRAM/RAM is available |

```powershell
ollama --version
ollama pull qwen3:4b
ollama ps
```

### 3. Start Backend & Frontend

On first startup, the backend **automatically creates the `cracklab` PostgreSQL database if missing**, runs all Alembic migrations in `database/migrations/`, verifies all **33 tables**, and idempotently seeds **AZ-900**, **AZ-104**, and **AZ-400** while preserving existing data across restarts.

#### Windows (PowerShell)

```powershell
# Terminal 1 — Backend API (http://127.0.0.1:8000/api/docs)
cd backend
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

# Terminal 2 — Frontend Web App (http://localhost:3000)
cd frontend
npm install
npm run dev
```

#### Linux / macOS (Bash)

```bash
# Terminal 1 — Backend API (http://127.0.0.1:8000/api/docs)
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

# Terminal 2 — Frontend Web App (http://localhost:3000)
cd frontend
npm install
npm run dev
```

### 4. Verify Local Stack & Inference

| Service | Local URL | Purpose |
| :--- | :--- | :--- |
| **Web Application** | `http://localhost:3000` | Dashboard, Notes, MCQ Lab, Written Exam Lab |
| **Local AI Workbench** | `http://localhost:3000/ai-test` | Hardware telemetry, model inventory & live prompt tests |
| **Interactive API Docs** | `http://127.0.0.1:8000/api/docs` | Swagger / OpenAPI explorer |
| **Readiness Probe** | `http://127.0.0.1:8000/api/health/ready` | Live PostgreSQL + Ollama health check |

```powershell
# Verify Ollama status and run a live local inference smoke test
Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/ai/status"
Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/ai/test" -Method Post
```

---

## Environment Configuration

Copy [`.env.example`](.env.example) to `.env` (gitignored). Both the frontend ([`frontend/next.config.ts`](frontend/next.config.ts)) and backend ([`backend/app/core/config.py`](backend/app/core/config.py)) read from the repository root `.env`.

| Variable | Default | Description |
| :--- | :--- | :--- |
| `APP_ENV` | `development` | `development`, `testing`, or `production` |
| `DB_HOST` / `DB_PORT` | `localhost` / `5432` | Local PostgreSQL host and port |
| `DB_USER` / `DB_PASSWORD` | `postgres` / *(empty)* | PostgreSQL credentials (`DATABASE_URL` overrides `DB_*` if set) |
| `DB_NAME` / `DB_ADMIN_DB` | `cracklab` / `postgres` | Application DB name and maintenance DB for auto-creation |
| `AUTO_INIT_DB` / `AUTO_SEED_CATALOG` | `true` (dev) / `true` | Auto-create DB, run Alembic head, verify 33 tables, seed certs |
| `OLLAMA_BASE_URL` | `http://localhost:11434` | Must be loopback (`localhost`, `127.0.0.1`, or `::1`) |
| `OLLAMA_MODEL` | `qwen3:4b` | Active locally installed Ollama model tag |
| `OLLAMA_NUM_CTX` / `OLLAMA_NUM_PARALLEL` | `4096` / `1` | Context window and concurrency budget tuned for local RAM |
| `OLLAMA_THINK` | `false` | Enables or disables Qwen3 thinking traces |
| `AI_TEMPERATURE` / `AI_MAX_TOKENS` | `0.3` / `4096` | Generation determinism and output token cap |
| `AI_TIMEOUT_SECONDS` / `AI_MAX_RETRIES` | `180.0` / `2` | Per-request timeout and structured validation retry count |
| `SIMILARITY_DUPLICATE_THRESHOLD` | `0.72` | Cosine similarity cutoff for MCQ non-repetition (`0.30`–`0.99`) |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:3000,http://127.0.0.1:3000` | Comma-separated frontend origins allowed by FastAPI |
| `NEXT_PUBLIC_API_BASE_URL` | `http://localhost:8000/api` | Backend API base URL consumed by Next.js |

---

## API Reference

All routes are mounted under `/api` with interactive OpenAPI documentation at `/api/docs`.

| Route Group | Base Prefix | Core Capabilities |
| :--- | :--- | :--- |
| **Health** | `/api/health` | Liveness and PostgreSQL + Ollama readiness probes |
| **Dashboard** | `/api/dashboard` | Aggregated scores, exam history, weak topics, certification inventory |
| **Local AI** | `/api/ai` | Live Ollama status, hardware telemetry, model inventory, smoke tests, SSE generation |
| **Certifications** | `/api/certifications` | Catalog lookup plus dynamic domain, topic, and subtopic management |
| **Learning Resources** | `/api/resources` | File/batch upload, text & controlled URL ingestion, reprocessing, chunk inspection |
| **Notes** | `/api/notes` | Grounded AI note generation, section regeneration, CRUD, search, bookmarks, revision status |
| **MCQ Lab** | `/api/mcq` | Template analysis, AI MCQ batch generation, QC authoring, timed exams & results |
| **Error Review & Revision** | `/api/revision` | Persistent wrong-answer history and Mode A / Mode B revision exam launcher |
| **Written Exam Lab** | `/api/written-exam` | Written question bank, AI generation, hybrid deterministic/rubric grading & history |

<details>
<summary><strong>Expand Full REST Endpoint Directory (56 Endpoints)</strong></summary>

| Method | Endpoint | Summary |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Basic backend liveness check |
| `GET` | `/api/health/ready` | Deep readiness check for PostgreSQL and Ollama |
| `GET` | `/api/dashboard` | Platform progress metrics, weak topics, and certification summaries |
| `GET` | `/api/ai/status` | Live Ollama connection status, configured model readiness & hardware profile |
| `GET` | `/api/ai/models` | Locally installed and currently loaded Ollama models |
| `POST` | `/api/ai/test` | Live inference smoke test (structured JSON or text) |
| `POST` | `/api/ai/test-inference` | Backward-compatible structured inference smoke test |
| `POST` | `/api/ai/generate` | Multi-task local generation with optional SSE streaming |
| `GET` | `/api/certifications` | List certifications with domains, topics, and subtopics |
| `GET` | `/api/certifications/{code}` | Fetch single certification hierarchy (`AZ-900`, `AZ-104`, `AZ-400`) |
| `POST` | `/api/certifications/{code}/domains` | Add an exam domain to a certification |
| `PATCH` | `/api/certifications/domains/{domain_id}` | Update exam domain metadata or mark objectives verified |
| `POST` | `/api/certifications/topics` | Add a topic under an exam domain |
| `PATCH` | `/api/certifications/topics/{topic_id}` | Update an exam topic |
| `POST` | `/api/certifications/subtopics` | Add a subtopic under an exam topic |
| `GET` | `/api/resources` | List & filter ingested learning resources |
| `GET` | `/api/resources/{resource_id}` | Inspect resource metadata, files, sources, and latest job |
| `POST` | `/api/resources/upload` | Upload a single `.pdf`, `.docx`, `.txt`, or `.md` resource |
| `POST` | `/api/resources/upload-batch` | Batch-upload multiple resources with duplicate detection |
| `POST` | `/api/resources/text` | Ingest raw study text directly |
| `POST` | `/api/resources/url` | Fetch & ingest a controlled public documentation URL |
| `POST` | `/api/resources/{resource_id}/process` | Process, retry, or refresh chunks for a resource |
| `POST` | `/api/resources/{resource_id}/reprocess` | Alias for reprocessing a resource |
| `GET` | `/api/resources/{resource_id}/status` | Retrieve processing status and job execution history |
| `GET` | `/api/resources/{resource_id}/chunks` | Inspect extracted, heading-aware resource chunks |
| `DELETE` | `/api/resources/{resource_id}` | Delete a resource and clean up stored uploads |
| `GET` | `/api/notes/sections/catalog` | Return all 20 canonical study note section definitions |
| `GET` | `/api/notes/knowledge/bundle` | Retrieve structured knowledge chunks for downstream MCQ generation |
| `GET` | `/api/notes` | Search and filter study notes by cert, domain, topic, bookmark, or status |
| `GET` | `/api/notes/{note_id}` | Retrieve full note with sections, sources, bookmark, and revision data |
| `POST` | `/api/notes` | Create a structured study note manually |
| `POST` | `/api/notes/generate` | Generate a source-grounded study note via local Ollama |
| `POST` | `/api/notes/{note_id}/regenerate` | Regenerate selected section(s) or the full note |
| `PUT` / `PATCH` | `/api/notes/{note_id}` | Edit note metadata, sections, bookmarks, or revision state |
| `POST` | `/api/notes/{note_id}/bookmark` | Toggle or set a note bookmark with optional memo |
| `POST` | `/api/notes/{note_id}/revision-status` | Update revision status and increment review count |
| `DELETE` | `/api/notes/{note_id}` | Delete a study note and associated records |
| `GET` | `/api/mcq/templates` | List exam simulation templates |
| `POST` | `/api/mcq/templates/analyze` | Analyze an uploaded exam resource into a reusable template |
| `GET` | `/api/mcq/questions/stats` | Count total approved, exposed, and fresh unexposed questions |
| `POST` | `/api/mcq/questions` | Author a QC-validated, duplicate-checked MCQ |
| `POST` | `/api/mcq/generate` | Generate a QC-validated, deduplicated batch of MCQs via Ollama |
| `POST` | `/api/mcq/exams/start` | Launch a timed MCQ exam (answer-key stripped) |
| `GET` | `/api/mcq/exams` | List recent exam sessions |
| `GET` | `/api/mcq/exams/{session_id}` | Fetch active exam state (strictly isolated from answer keys) |
| `PUT` | `/api/mcq/exams/{session_id}/answers` | Save answer selections, flags, and time spent |
| `POST` | `/api/mcq/exams/{session_id}/submit` | Submit exam, grade responses, and update performance/error logs |
| `GET` | `/api/mcq/exams/{session_id}/results` | Retrieve post-submission review with explanations & distractors |
| `GET` | `/api/revision/incorrect` | Query persistent Error Review log with mastery filtering |
| `POST` | `/api/revision/exams/start` | Launch Mode A (original errors) or Mode B (fresh AI) revision exam |
| `GET` | `/api/written-exam/questions` | List written prompts (expected answers hidden prior to submission) |
| `POST` | `/api/written-exam/questions` | Create a written question with rubric and accepted alternatives |
| `POST` | `/api/written-exam/generate` | Generate written technical questions via local Ollama |
| `POST` | `/api/written-exam/submit` | Submit and grade a written response (deterministic first, AI rubric fallback) |
| `GET` | `/api/written-exam/submissions` | Review recent written submissions and grading breakdowns |

</details>

---

## Database Schema

CrackLab maintains **33 PostgreSQL tables** versioned via Alembic ([`database/migrations/`](database/migrations/)) with a full DDL reference in [`database/schema/cracklab_schema.sql`](database/schema/cracklab_schema.sql).

| Domain | Count | Tables |
| :--- | :---: | :--- |
| **Certification Management** | 4 | `certifications`, `exam_domains`, `exam_topics`, `exam_subtopics` |
| **Learning Resources & Notes** | 10 | `resources`, `resource_files`, `resource_sources`, `resource_processing_jobs`, `resource_chunks`, `notes`, `note_sections`, `note_sources`, `note_bookmarks`, `note_revision_status` |
| **MCQ System** | 5 | `questions`, `question_options`, `question_tags`, `question_sources`, `question_generation_batches` |
| **Written Examination** | 4 | `written_questions`, `written_answer_rubrics`, `written_submissions`, `written_evaluations` |
| **Exam Engine** | 6 | `exam_templates`, `exam_sessions`, `exam_session_questions`, `exam_attempts`, `answer_attempts`, `exam_results` |
| **Performance & Revision** | 4 | `topic_performance`, `incorrect_question_records`, `question_exposure_history`, `revision_exam_sessions` |

---

## Security and Reliability

- **Loopback-Only AI Enforcement:** `OLLAMA_BASE_URL` is strictly validated by Pydantic to allow only `localhost`, `127.0.0.1`, or `::1` so your local inference daemon is never routed to or exposed as a public service.
- **SSRF-Hardened URL Ingestion:** Controlled URL fetches validate every hostname via DNS resolution and inspect every redirect hop (max 5 hops, 5 MB payload cap), blocking loopback, private, link-local, multicast, and reserved IP ranges &mdash; with zero recursive crawling.
- **Strict Exam Answer Isolation:** Active MCQ sessions and written prompt listings strip `is_correct`, `expected_answer`, explanations, and distractor rationales until after submission.
- **Non-Destructive Database Bootstrap:** Startup migrations never drop existing databases or overwrite user notes, exam history, or error logs.
- **Secret Hygiene:** `.env` and `backend/uploads/` are excluded in [`.gitignore`](.gitignore); only placeholder templates live in [`.env.example`](.env.example).

---

## Testing and Code Quality

### Backend (`pytest` & `ruff`)

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest
.\.venv\Scripts\python.exe -m ruff check app tests
```

> [!TIP]
> The backend test suite (`test_cracklab_platform.py`, `test_ai_integration.py`, `test_notes_engine_phase3.py`) runs against isolated temporary Alembic-migrated databases automatically &mdash; it will never touch your local PostgreSQL `cracklab` data.

### Frontend (`TypeScript`, `ESLint`, `Vitest`, `Next.js`)

```powershell
cd frontend
npm run typecheck
npm run lint
npm run build
```

---

## Repository Structure

```text
CrackLab/
├── docs/
│   └── assets/
│       └── cracklab-banner.svg      # Vector hero banner
├── frontend/                        # Next.js 15 + React 19 + TypeScript + Tailwind CSS v4
│   ├── app/                         # Routes: /, /notes, /mcq-lab, /written-exam, /ai-test
│   ├── components/                  # Layout, Notes, MCQ, Written Exam & Shared UI components
│   ├── hooks/                       # Exam timer hook
│   ├── lib/                         # API client & environment helpers
│   ├── services/                    # Typed REST/SSE API client layer
│   └── types/                       # Shared TypeScript API contracts
├── backend/                         # FastAPI + SQLAlchemy 2.0 + Pydantic v2 + Ollama
│   ├── app/
│   │   ├── ai/                      # Ollama client, model manager, hardware profiler, validators
│   │   ├── api/routes/              # 9 modular REST & SSE route groups
│   │   ├── core/                    # Settings, structured logging, exception handlers
│   │   ├── db/                      # Engine, session management, auto-init & 33-table verifier
│   │   ├── exam_engine/             # MCQ generator, QC gate, deduplicator, runner, revision & written grader
│   │   ├── models/                  # SQLAlchemy ORM models across 6 schema domains
│   │   ├── notes_engine/            # PDF/DOCX/MD/URL extractors, chunker, grounding & source tracker
│   │   ├── schemas/                 # Pydantic v2 API request/response schemas
│   │   └── services/                # Dashboard aggregation & resource ingestion helpers
│   └── tests/                       # Isolated Alembic-backed pytest test suites
├── database/
│   ├── migrations/                  # Alembic migration history (0001 initial + 0002 Phase 3 Notes)
│   ├── schema/                      # Full PostgreSQL DDL reference (cracklab_schema.sql)
│   └── seeds/                       # Idempotent AZ-900, AZ-104 & AZ-400 catalog seeder
├── .env.example                     # Safe placeholder-only environment template
├── .gitignore                       # Secret, upload, cache & artifact ignore rules
└── README.md
```

---

<div align="center">

Built with discipline for local-first Azure mastery &mdash; **AZ-900 &middot; AZ-104 &middot; AZ-400**

<a href="#overview">Back to top &uarr;</a>

</div>
