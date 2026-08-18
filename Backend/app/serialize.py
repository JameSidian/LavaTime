from __future__ import annotations

import json
import uuid

from sqlalchemy.orm import Session, selectinload

from . import models
from .schemas import (
    ProjectOut,
    ReviewEventOut,
    StepOut,
    StepReferenceOut,
    TaskOut,
    TaskTemplateOut,
    TemplateStepIn,
)


def serialize_step(step: models.Step, number_by_id: dict[str, str]) -> StepOut:
    similar = [number_by_id.get(link.project_id, link.project_id) for link in step.similar_links]
    raw_refs = json.loads(step.references_json or "[]")
    refs = [StepReferenceOut(label=r.get("label", ""), path=r.get("path", "")) for r in raw_refs]
    return StepOut(
        id=step.id,
        task_id=step.task_id,
        tool=step.tool,
        timestamp=step.timestamp,
        title=step.title,
        file_path=step.file_path,
        summary=step.summary,
        reasoning=step.reasoning,
        time_spent_hrs=step.time_spent_hrs,
        things_changed=step.things_changed,
        correspondence=step.correspondence,
        screenshot_name=step.screenshot_url,
        similar_projects=similar,
        created_via=step.created_via,
        references=refs,
        completed_at=step.completed_at,
    )


def serialize_task(task: models.Task, number_by_id: dict[str, str]) -> TaskOut:
    steps = sorted(task.steps, key=lambda s: (s.position, s.timestamp, s.id))
    children = sorted(task.subtasks or [], key=lambda t: (t.position, t.date, t.id))
    return TaskOut(
        id=task.id,
        project_id=task.project_id,
        title=task.title,
        description=task.description,
        date=task.date,
        assignee_id=task.assignee_id,
        status=task.status,
        parent_id=task.parent_id,
        reviewer_id=task.reviewer_id,
        review_status=task.review_status or "none",
        review_requested_at=task.review_requested_at,
        review_decided_at=task.review_decided_at,
        steps=[serialize_step(s, number_by_id) for s in steps],
        subtasks=[serialize_task(c, number_by_id) for c in children],
    )


def serialize_review_event(event: models.ReviewEvent) -> ReviewEventOut:
    return ReviewEventOut(
        id=event.id,
        task_id=event.task_id,
        actor_id=event.actor_id,
        event_type=event.event_type,
        note=event.note,
        created_at=event.created_at,
    )


def serialize_project(project: models.Project, number_by_id: dict[str, str]) -> ProjectOut:
    roots = [t for t in project.tasks if not t.parent_id]
    return ProjectOut(
        id=project.id,
        number=project.number,
        name=project.name,
        client=project.client,
        status=project.status,
        tasks=[serialize_task(t, number_by_id) for t in roots],
    )


def project_numbers(db: Session) -> dict[str, str]:
    return {p.id: p.number for p in db.query(models.Project).all()}


def _task_options():
    return (
        selectinload(models.Project.tasks).selectinload(models.Task.steps).selectinload(models.Step.similar_links),
        selectinload(models.Project.tasks)
        .selectinload(models.Task.subtasks)
        .selectinload(models.Task.steps)
        .selectinload(models.Step.similar_links),
    )


def load_projects(db: Session, org_id: str) -> list[models.Project]:
    return (
        db.query(models.Project)
        .options(*_task_options())
        .filter(models.Project.org_id == org_id)
        .all()
    )


def load_project(db: Session, org_id: str, ident: str) -> models.Project | None:
    q = (
        db.query(models.Project)
        .options(*_task_options())
        .filter(models.Project.org_id == org_id)
    )
    return q.filter((models.Project.id == ident) | (models.Project.number == ident)).one_or_none()


def serialize_template(tpl: models.TaskTemplate) -> TaskTemplateOut:
    raw = json.loads(tpl.steps_json or "[]")
    steps = [TemplateStepIn(tool=item["tool"], title=item["title"]) for item in raw]
    return TaskTemplateOut(
        id=tpl.id,
        name=tpl.name,
        task_title=tpl.task_title,
        task_description=tpl.task_description,
        steps=steps,
        built_in=tpl.built_in,
    )


def new_id(prefix: str) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:12]}"
