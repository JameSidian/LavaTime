from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from .config import settings


class Base(DeclarativeBase):
    pass


connect_args = {"check_same_thread": False} if settings.database_url.startswith("sqlite") else {}
engine = create_engine(settings.database_url, connect_args=connect_args)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def ensure_schema() -> None:
    """Add columns create_all will not alter on an existing SQLite file."""
    inspector = inspect(engine)
    tables = inspector.get_table_names()
    if "steps" in tables:
        cols = {c["name"] for c in inspector.get_columns("steps")}
        if "completed_at" not in cols:
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE steps ADD COLUMN completed_at DATETIME"))
                conn.execute(text("UPDATE steps SET completed_at = timestamp WHERE completed_at IS NULL"))
        if "references_json" not in cols:
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE steps ADD COLUMN references_json TEXT NOT NULL DEFAULT '[]'"))
        if "position" not in cols:
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE steps ADD COLUMN position INTEGER NOT NULL DEFAULT 0"))
                rows = conn.execute(
                    text("SELECT id, task_id FROM steps ORDER BY task_id, timestamp, id")
                ).fetchall()
                counts: dict[str, int] = {}
                for step_id, task_id in rows:
                    pos = counts.get(task_id, 0)
                    conn.execute(
                        text("UPDATE steps SET position = :pos WHERE id = :id"),
                        {"pos": pos, "id": step_id},
                    )
                    counts[task_id] = pos + 1
    if "tasks" in tables:
        tcols = {c["name"] for c in inspector.get_columns("tasks")}
        if "parent_id" not in tcols:
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE tasks ADD COLUMN parent_id VARCHAR(64)"))
        if "position" not in tcols:
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE tasks ADD COLUMN position INTEGER NOT NULL DEFAULT 0"))
        if "reviewer_id" not in tcols:
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE tasks ADD COLUMN reviewer_id VARCHAR(64)"))
        if "review_status" not in tcols:
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE tasks ADD COLUMN review_status VARCHAR(32) NOT NULL DEFAULT 'none'"))
        if "review_requested_at" not in tcols:
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE tasks ADD COLUMN review_requested_at DATETIME"))
        if "review_decided_at" not in tcols:
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE tasks ADD COLUMN review_decided_at DATETIME"))
    Base.metadata.create_all(bind=engine)
