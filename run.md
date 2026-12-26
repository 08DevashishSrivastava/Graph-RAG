# NexusGraph AI — Complete Run Guide (Windows PowerShell)

## 1. Prerequisites

- Python 3.11+ (verified: 3.12.10)
- Node.js 20+ (verified: v26.13.0)
- Docker Desktop with WSL2 backend
- Git

## 2. Configure Environment

```powershell
Copy-Item .env.example .env
```

Open `.env` and set:
- `GEMINI_API_KEY`: Get a free key from Google AI Studio (`https://aistudio.google.com/apikey`).
- `ADMIN_API_TOKEN`: Any strong random string for protecting ingestion/evaluation mutation APIs.
- `NEO4J_PASSWORD`: Keep default for local Docker or set your own.

## 3. Start with Docker Compose (Recommended)

```powershell
docker compose up --build
```

URLs:
- Frontend: `http://localhost:3000`
- Backend: `http://localhost:8000`
- API Docs: `http://localhost:8000/docs`
- Neo4j Browser: `http://localhost:7474`

## 4. Ingest the 5-Question Smoke Dataset

Expensive LLM extraction is **never** run automatically at startup. Run it explicitly:

```powershell
docker compose exec backend python scripts/ingest_hotpotqa.py --split smoke --sample-size 5 --seed 42
```

To skip LLM entity extraction and only index vectors first:

```powershell
docker compose exec backend python scripts/ingest_hotpotqa.py --split smoke --sample-size 5 --seed 42 --skip-extraction
```

## 5. Run Backend & Frontend Independently (No Docker for App Code)

**Backend:**
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

**Frontend:**
```powershell
cd frontend
npm install
npm run dev
```

## 6. Run Unit Tests

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
python -m pytest tests/test_core.py -v
```

## 7. Stop the Project

```powershell
docker compose down
```

## 8. Troubleshooting

- **Neo4j not ready yet**: Wait 20–30 seconds for the Neo4j health check to pass.
- **Gemini HTTP 429 (Quota Exhausted)**: Wait for rate-limit reset or switch `LLM_PROVIDER=mock` in `.env` for offline testing.
- **Port already in use**: Update `FRONTEND_PORT`, `BACKEND_PORT`, `NEO4J_HTTP_PORT`, or `NEO4J_BOLT_PORT` in `.env`.
