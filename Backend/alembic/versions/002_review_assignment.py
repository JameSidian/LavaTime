"""review assignment fields and events

Revision ID: 002
Revises: 001
Create Date: 2026-08-18
"""

from alembic import op
import sqlalchemy as sa

revision = "002"
down_revision = "001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = inspector.get_table_names()
    if "tasks" in tables:
        tcols = {c["name"] for c in inspector.get_columns("tasks")}
        if "reviewer_id" not in tcols:
            op.add_column("tasks", sa.Column("reviewer_id", sa.String(64), nullable=True))
        if "review_status" not in tcols:
            op.add_column(
                "tasks",
                sa.Column("review_status", sa.String(32), nullable=False, server_default="none"),
            )
        if "review_requested_at" not in tcols:
            op.add_column("tasks", sa.Column("review_requested_at", sa.DateTime(), nullable=True))
        if "review_decided_at" not in tcols:
            op.add_column("tasks", sa.Column("review_decided_at", sa.DateTime(), nullable=True))
    if "review_events" not in tables:
        op.create_table(
            "review_events",
            sa.Column("id", sa.String(64), primary_key=True),
            sa.Column("task_id", sa.String(64), sa.ForeignKey("tasks.id"), nullable=False),
            sa.Column("actor_id", sa.String(64), sa.ForeignKey("users.id"), nullable=False),
            sa.Column("event_type", sa.String(32), nullable=False),
            sa.Column("note", sa.Text(), nullable=True),
            sa.Column("created_at", sa.DateTime(), nullable=False),
        )


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = inspector.get_table_names()
    if "review_events" in tables:
        op.drop_table("review_events")
    if "tasks" in tables:
        tcols = {c["name"] for c in inspector.get_columns("tasks")}
        for col in ("review_decided_at", "review_requested_at", "review_status", "reviewer_id"):
            if col in tcols:
                op.drop_column("tasks", col)
