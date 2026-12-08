# CrackLab

**Local-First AI Azure Certification Examination & Learning Platform** for **AZ-900**, **AZ-104**, and **AZ-400**, powered by **PostgreSQL**, **FastAPI**, **Next.js**, and **Ollama (`qwen3:4b`)**.

## Product Modules (Strictly Three)

1. **Notes** — Ingest PDFs, exam templates, text files, or curated Microsoft Learn URLs; build and review structured Azure study notes with search, bookmarks, and revision tracking.
2. **MCQ Lab** — Analyze exam templates, generate BRUTAL/EXPERT original MCQs via local Ollama with Quality Control and non-repetition, run timed exams with strict answer-key isolation, track mistakes in **Error Review**, and launch **Mode A (Original Errors)** or **Mode B (Fresh AI Scenarios)** revision exams.
3. **Written Exam Lab** — Short answers, exact commands (`ss`, `docker ps`, Azure CLI, PowerShell), definitions, troubleshooting, and scenario explanations graded deterministically first and via local AI rubric for descriptive responses.

## Repository Structure

```text
CrackLab/
├── frontend/     # Next.js (App Router) + React + TypeScript + Tailwind CSS
├── backend/      # FastAPI + SQLAlchemy 2.x + Pydantic v2 + Ollama AI
├── database/     # Alembic migrations (30 tables), PostgreSQL DDL reference, idempotent seeds
├── .env          # Local active environment (gitignored)
├── .env.example  # Placeholder-only template
└── .gitignore
```

## Local Setup & Startup

### 1. PostgreSQL
Ensure local PostgreSQL is running (e.g., Windows service `postgresql-x64-18`), then set `DB_PASSWORD` in `.env`. On backend startup, CrackLab automatically creates `cracklab` if missing, applies Alembic migrations (`database/migrations/`), verifies all 30 tables, and preserves existing data across restarts.

### 2. Local AI (Ollama + Qwen3 4B for 16 GB RAM / Intel Integrated Graphics)
1. Download and install Ollama for Windows: [https://ollama.com/download/windows](https://ollama.com/download/windows)
2. Pull the initial model manually (CrackLab never auto-downloads models):
```powershell
ollama --version
ollama pull qwen3:4b
# Upgrade later if desired (update OLLAMA_MODEL=qwen3:8b in .env):
# ollama pull qwen3:8b
# Fast fallback: ollama pull qwen3:1.7b
```
3. Verify local inference through Ollama and CrackLab:
```powershell
ollama ps
# After starting backend:
Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/ai/status"
Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/ai/test-inference" -Method Post
```

### 3. Run Locally (Windows PowerShell)
```powershell
# Terminal 1 — Backend (http://127.0.0.1:8000/api/docs)
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

# Terminal 2 — Frontend (http://localhost:3000)
cd frontend
npm run dev
```

### 4. Run Locally (Linux / macOS)
```bash
# Terminal 1 — Backend
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

# Terminal 2 — Frontend
cd frontend
npm install
npm run dev
```
