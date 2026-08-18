# Loadpath API

Phase 0 backend: FastAPI + SQLAlchemy, Postgres via Docker (SQLite works for local/dev).

## Postgres (preferred)

```powershell
cd Backend
copy .env.example .env
docker compose up -d
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

## SQLite (no Docker)

In `.env`:

```
DATABASE_URL=sqlite:///./loadpath.db
CURRENT_USER_ID=u-james
ORG_ID=org-sidian
```

Then `uvicorn app.main:app --reload --port 8000`. Tables and seed data are created on startup.

## Tests

```powershell
pytest
```

Draft confirm/dismiss routes return 501 until Phase 1.
