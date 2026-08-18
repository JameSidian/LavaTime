from datetime import date, datetime

from sqlalchemy import Date, DateTime, Float, ForeignKey, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


class Organization(Base):
    __tablename__ = "organizations"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(200))
    plan: Mapped[str] = mapped_column(String(50), default="prototype")

    users: Mapped[list["User"]] = relationship(back_populates="org")
    projects: Mapped[list["Project"]] = relationship(back_populates="org")


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    org_id: Mapped[str] = mapped_column(ForeignKey("organizations.id"))
    name: Mapped[str] = mapped_column(String(200))
    email: Mapped[str] = mapped_column(String(200))
    initials: Mapped[str] = mapped_column(String(8))
    color: Mapped[str] = mapped_column(String(16), default="#5d5294")
    role: Mapped[str] = mapped_column(String(32), default="engineer")
    title: Mapped[str] = mapped_column(String(120), default="")

    org: Mapped[Organization] = relationship(back_populates="users")
    tasks: Mapped[list["Task"]] = relationship(
        back_populates="assignee",
        foreign_keys="Task.assignee_id",
    )


class Project(Base):
    __tablename__ = "projects"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    org_id: Mapped[str] = mapped_column(ForeignKey("organizations.id"))
    number: Mapped[str] = mapped_column(String(32), index=True)
    name: Mapped[str] = mapped_column(String(300))
    client: Mapped[str] = mapped_column(String(200))
    status: Mapped[str] = mapped_column(String(32), default="active")

    org: Mapped[Organization] = relationship(back_populates="projects")
    tasks: Mapped[list["Task"]] = relationship(back_populates="project", cascade="all, delete-orphan")


class Task(Base):
    __tablename__ = "tasks"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id"))
    title: Mapped[str] = mapped_column(String(400))
    description: Mapped[str] = mapped_column(Text, default="")
    date: Mapped[date] = mapped_column(Date)
    assignee_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    status: Mapped[str] = mapped_column(String(32), default="not-started")
    parent_id: Mapped[str | None] = mapped_column(ForeignKey("tasks.id"), nullable=True)
    position: Mapped[int] = mapped_column(default=0)
    reviewer_id: Mapped[str | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    review_status: Mapped[str] = mapped_column(String(32), default="none")
    review_requested_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    review_decided_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    project: Mapped[Project] = relationship(back_populates="tasks")
    assignee: Mapped[User] = relationship(back_populates="tasks", foreign_keys=[assignee_id])
    reviewer: Mapped["User | None"] = relationship(foreign_keys=[reviewer_id])
    steps: Mapped[list["Step"]] = relationship(back_populates="task", cascade="all, delete-orphan")
    parent: Mapped["Task | None"] = relationship(
        back_populates="subtasks",
        remote_side="Task.id",
        foreign_keys=[parent_id],
    )
    subtasks: Mapped[list["Task"]] = relationship(
        back_populates="parent",
        cascade="all, delete-orphan",
        foreign_keys=[parent_id],
    )
    review_events: Mapped[list["ReviewEvent"]] = relationship(
        back_populates="task",
        cascade="all, delete-orphan",
    )


class Step(Base):
    __tablename__ = "steps"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    task_id: Mapped[str] = mapped_column(ForeignKey("tasks.id"))
    tool: Mapped[str] = mapped_column(String(32))
    timestamp: Mapped[datetime] = mapped_column(DateTime)
    title: Mapped[str] = mapped_column(String(400))
    file_path: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    reasoning: Mapped[str | None] = mapped_column(Text, nullable=True)
    time_spent_hrs: Mapped[float | None] = mapped_column(Float, nullable=True)
    things_changed: Mapped[str | None] = mapped_column(Text, nullable=True)
    correspondence: Mapped[str | None] = mapped_column(Text, nullable=True)
    screenshot_url: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    created_via: Mapped[str] = mapped_column(String(32), default="manual")
    completed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    references_json: Mapped[str] = mapped_column(Text, default="[]")
    position: Mapped[int] = mapped_column(default=0)

    task: Mapped[Task] = relationship(back_populates="steps")
    similar_links: Mapped[list["StepSimilarProject"]] = relationship(
        back_populates="step", cascade="all, delete-orphan"
    )


class ReviewEvent(Base):
    __tablename__ = "review_events"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    task_id: Mapped[str] = mapped_column(ForeignKey("tasks.id"))
    actor_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    event_type: Mapped[str] = mapped_column(String(32))
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime)

    task: Mapped["Task"] = relationship(back_populates="review_events")
    actor: Mapped["User"] = relationship()


class StepSimilarProject(Base):
    __tablename__ = "step_similar_projects"
    __table_args__ = (UniqueConstraint("step_id", "project_id"),)

    step_id: Mapped[str] = mapped_column(ForeignKey("steps.id"), primary_key=True)
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id"), primary_key=True)

    step: Mapped[Step] = relationship(back_populates="similar_links")
    project: Mapped[Project] = relationship()


class TaskTemplate(Base):
    __tablename__ = "task_templates"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    org_id: Mapped[str] = mapped_column(ForeignKey("organizations.id"))
    name: Mapped[str] = mapped_column(String(200))
    task_title: Mapped[str] = mapped_column(String(400))
    task_description: Mapped[str] = mapped_column(Text, default="")
    steps_json: Mapped[str] = mapped_column(Text, default="[]")
    built_in: Mapped[bool] = mapped_column(default=False)
