from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .db import Base, SessionLocal, engine, ensure_schema
from .models import Organization  # noqa: F401
from .routers import router as api_router
from .seed import heal_task_statuses, seed, seed_templates


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    ensure_schema()
    db = SessionLocal()
    try:
        seed(db)
        seed_templates(db)
        heal_task_statuses(db)
    finally:
        db.close()
    yield


app = FastAPI(title="Loadpath API", version="0.1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(api_router, prefix="/api")


@app.get("/health")
def health():
    return {"ok": True, "user": settings.current_user_id}
