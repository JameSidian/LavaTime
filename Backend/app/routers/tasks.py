from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session, selectinload

from ..config import settings
from ..db import get_db
from .. import models
import json as _json

from ..schemas import (
    CreateStepIn,
    DecideReviewIn,
    ReorderSubtasksIn,
    RequestReviewIn,
    ReviewEventOut,
    StepOut,
    TaskOut,
    UpdateStepIn,
    UpdateTaskIn,
)
from ..serialize import new_id, project_numbers, serialize_review_event, serialize_step, serialize_task
from ..task_status import sync_task_status
from ..review import cascade_approve, log_review_event, reset_review_if_stale

router = APIRouter()


def _task(db: Session, task_id: str) -> models.Task:
    task = (
        db.query(models.Task)
        .options(
            selectinload(models.Task.steps).selectinload(models.Step.similar_links),
            selectinload(models.Task.subtasks).selectinload(models.Task.steps),
            selectinload(models.Task.subtasks).selectinload(models.Task.review_events),
            selectinload(models.Task.parent).selectinload(models.Task.subtasks).selectinload(models.Task.steps),
            selectinload(models.Task.review_events),
        )
        .filter(models.Task.id == task_id)
        .one_or_none()
    )
    if not task:
        raise HTTPException(404, "Task not found")
    project = db.get(models.Project, task.project_id)
    if not project or project.org_id != settings.org_id:
        raise HTTPException(404, "Task not found")
    return task


def _sync_with_parent(db: Session, task: models.Task) -> None:
    db.flush()
    db.refresh(task, attribute_names=["steps", "subtasks"])
    sync_task_status(task)
    reset_review_if_stale(task)
    if not task.parent_id:
        return
    parent = (
        db.query(models.Task)
        .options(selectinload(models.Task.subtasks).selectinload(models.Task.steps), selectinload(models.Task.steps))
        .filter(models.Task.id == task.parent_id)
        .one()
    )
    db.refresh(parent, attribute_names=["subtasks", "steps"])
    for child in parent.subtasks:
        db.refresh(child, attribute_names=["steps", "status"])
        sync_task_status(child)
    sync_task_status(parent)
    reset_review_if_stale(parent)


@router.delete("/tasks/{task_id}", status_code=204)
def delete_task(task_id: str, db: Session = Depends(get_db)):
    task = _task(db, task_id)
    parent = task.parent
    db.delete(task)
    db.flush()
    if parent is not None:
        parent = (
            db.query(models.Task)
            .options(selectinload(models.Task.subtasks), selectinload(models.Task.steps))
            .filter(models.Task.id == parent.id)
            .one_or_none()
        )
        if parent is not None:
            sync_task_status(parent)
            reset_review_if_stale(parent)
    db.commit()
    return Response(status_code=204)


@router.post("/tasks/{task_id}/subtasks/reorder", response_model=TaskOut)
def reorder_subtasks(task_id: str, body: ReorderSubtasksIn, db: Session = Depends(get_db)):
    task = _task(db, task_id)
    children = list(task.subtasks or [])
    current = [c.id for c in children]
    if not current:
        raise HTTPException(400, "This task has no subtasks to reorder")
    if len(body.ordered_ids) != len(current) or set(body.ordered_ids) != set(current):
        raise HTTPException(400, "orderedIds must match the current subtasks")
    by_id = {c.id: c for c in children}
    for i, cid in enumerate(body.ordered_ids):
        by_id[cid].position = i
    db.commit()
    return serialize_task(_task(db, task_id), project_numbers(db))


@router.post("/tasks/{task_id}/steps/reorder", response_model=TaskOut)
def reorder_steps(task_id: str, body: ReorderSubtasksIn, db: Session = Depends(get_db)):
    task = _task(db, task_id)
    if task.subtasks:
        raise HTTPException(400, "This is a container task. Reorder steps on a subtask.")
    current = [s.id for s in task.steps]
    if not current:
        raise HTTPException(400, "This task has no steps to reorder")
    if len(body.ordered_ids) != len(current) or set(body.ordered_ids) != set(current):
        raise HTTPException(400, "orderedIds must match the current steps")
    by_id = {s.id: s for s in task.steps}
    for i, sid in enumerate(body.ordered_ids):
        by_id[sid].position = i
    db.commit()
    return serialize_task(_task(db, task_id), project_numbers(db))


@router.patch("/tasks/{task_id}", response_model=TaskOut)
def update_task(task_id: str, body: UpdateTaskIn, db: Session = Depends(get_db)):
    task = _task(db, task_id)
    if body.status is not None:
        task.status = body.status
    if body.assignee_id is not None:
        if not db.get(models.User, body.assignee_id):
            raise HTTPException(400, "Unknown assignee")
        task.assignee_id = body.assignee_id
    if body.status is not None and task.status != "complete":
        reset_review_if_stale(task)
    db.commit()
    db.refresh(task)
    return serialize_task(task, project_numbers(db))


@router.post("/tasks/{task_id}/steps", response_model=StepOut)
def create_step(task_id: str, body: CreateStepIn, db: Session = Depends(get_db)):
    task = _task(db, task_id)
    if task.subtasks:
        raise HTTPException(400, "This is a container task. Log steps on a subtask.")
    stamp = body.timestamp or datetime.now()
    position = max((s.position for s in task.steps), default=-1) + 1
    step = models.Step(
        id=new_id("s"),
        task_id=task.id,
        tool=body.tool,
        timestamp=stamp,
        title=body.title.strip() or f"{body.tool} step",
        file_path=body.file_path or None,
        summary=body.summary or None,
        reasoning=body.reasoning or None,
        time_spent_hrs=body.time_spent_hrs,
        things_changed=body.things_changed or None,
        correspondence=body.correspondence or None,
        screenshot_url=body.screenshot_name or None,
        created_via="manual",
        references_json=_json.dumps([r.model_dump() for r in body.references]),
        completed_at=body.completed_at if body.completed_at is not None else stamp,
        position=position,
    )
    db.add(step)
    for number in body.similar_projects:
        project = (
            db.query(models.Project)
            .filter(models.Project.org_id == settings.org_id, models.Project.number == number)
            .one_or_none()
        )
        if project:
            db.add(models.StepSimilarProject(step_id=step.id, project_id=project.id))
    db.flush()
    _sync_with_parent(db, task)
    db.commit()
    db.refresh(step)
    return serialize_step(step, project_numbers(db))


def _step(db: Session, step_id: str) -> models.Step:
    step = (
        db.query(models.Step)
        .options(
            selectinload(models.Step.similar_links),
            selectinload(models.Step.task).selectinload(models.Task.steps),
            selectinload(models.Step.task).selectinload(models.Task.subtasks),
            selectinload(models.Step.task).selectinload(models.Task.parent).selectinload(models.Task.subtasks),
        )
        .filter(models.Step.id == step_id)
        .one_or_none()
    )
    if not step:
        raise HTTPException(404, "Step not found")
    project = db.get(models.Project, step.task.project_id)
    if not project or project.org_id != settings.org_id:
        raise HTTPException(404, "Step not found")
    return step


def _blank(value: str | None) -> str | None:
    if value is None:
        return None
    stripped = value.strip()
    return stripped or None


@router.patch("/steps/{step_id}", response_model=StepOut)
def update_step(step_id: str, body: UpdateStepIn, db: Session = Depends(get_db)):
    step = _step(db, step_id)
    fields = body.model_fields_set
    if "tool" in fields and body.tool:
        step.tool = body.tool
    if "title" in fields and body.title is not None:
        step.title = body.title.strip() or step.title
    if "file_path" in fields:
        step.file_path = _blank(body.file_path)
    if "summary" in fields:
        step.summary = _blank(body.summary)
    if "reasoning" in fields:
        step.reasoning = _blank(body.reasoning)
    if "time_spent_hrs" in fields:
        step.time_spent_hrs = body.time_spent_hrs
    if "things_changed" in fields:
        step.things_changed = _blank(body.things_changed)
    if "correspondence" in fields:
        step.correspondence = _blank(body.correspondence)
    if "screenshot_name" in fields:
        step.screenshot_url = _blank(body.screenshot_name)
    if "completed_at" in fields:
        step.completed_at = body.completed_at
    if "references" in fields:
        step.references_json = _json.dumps([r.model_dump() for r in body.references or []])
    if "similar_projects" in fields:
        step.similar_links.clear()
        db.flush()
        for number in body.similar_projects or []:
            project = (
                db.query(models.Project)
                .filter(models.Project.org_id == settings.org_id, models.Project.number == number)
                .one_or_none()
            )
            if project:
                db.add(models.StepSimilarProject(step_id=step.id, project_id=project.id))
    db.flush()
    _sync_with_parent(db, step.task)
    db.commit()
    return serialize_step(_step(db, step_id), project_numbers(db))


@router.delete("/steps/{step_id}", status_code=204)
def delete_step(step_id: str, db: Session = Depends(get_db)):
    step = _step(db, step_id)
    task = step.task
    db.delete(step)
    db.flush()
    _sync_with_parent(db, task)
    db.commit()
    return Response(status_code=204)


@router.post("/tasks/{task_id}/review/request", response_model=TaskOut)
def request_review(task_id: str, body: RequestReviewIn, db: Session = Depends(get_db)):
    task = _task(db, task_id)
    if task.status != "complete":
        raise HTTPException(400, "Task must be complete before requesting review")
    if task.review_status not in ("none", "changes_requested"):
        raise HTTPException(400, "Review can only be requested from none or changes_requested")
    if not db.get(models.User, body.reviewer_id):
        raise HTTPException(400, "Unknown reviewer")
    now = datetime.now()
    task.reviewer_id = body.reviewer_id
    task.review_status = "pending"
    task.review_requested_at = now
    task.review_decided_at = None
    log_review_event(task, "requested", at=now)
    db.commit()
    return serialize_task(_task(db, task_id), project_numbers(db))


@router.post("/tasks/{task_id}/review/decision", response_model=TaskOut)
def decide_review(task_id: str, body: DecideReviewIn, db: Session = Depends(get_db)):
    task = _task(db, task_id)
    if task.review_status != "pending":
        raise HTTPException(400, "Review is not pending")
    if body.decision not in ("approved", "changes_requested"):
        raise HTTPException(400, "decision must be approved or changes_requested")
    note = (body.note or "").strip() or None
    if body.decision == "changes_requested" and not note:
        raise HTTPException(400, "A note is required when requesting changes")
    now = datetime.now()
    task.review_status = body.decision
    task.review_decided_at = now
    if body.decision == "approved":
        cascade_approve(task, now)
    log_review_event(task, body.decision, note=note, at=now)
    db.commit()
    return serialize_task(_task(db, task_id), project_numbers(db))


@router.post("/tasks/{task_id}/review/cancel", response_model=TaskOut)
def cancel_review(task_id: str, db: Session = Depends(get_db)):
    task = _task(db, task_id)
    if task.review_status != "pending":
        raise HTTPException(400, "Review is not pending")
    task.review_status = "none"
    task.review_requested_at = None
    task.review_decided_at = None
    log_review_event(task, "cancelled")
    db.commit()
    return serialize_task(_task(db, task_id), project_numbers(db))


@router.get("/tasks/{task_id}/review/events", response_model=list[ReviewEventOut])
def list_review_events(task_id: str, db: Session = Depends(get_db)):
    task = _task(db, task_id)
    events = sorted(task.review_events, key=lambda e: (e.created_at, e.id))
    return [serialize_review_event(e) for e in events]
