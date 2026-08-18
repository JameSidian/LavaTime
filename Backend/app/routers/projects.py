import json

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..config import settings
from ..db import get_db
from .. import models
from ..schemas import CreateTaskIn, ProjectOut, TaskOut
from ..serialize import load_project, load_projects, new_id, project_numbers, serialize_project, serialize_task

router = APIRouter()


@router.get("/projects", response_model=list[ProjectOut])
def list_projects(db: Session = Depends(get_db)):
    nums = project_numbers(db)
    return [serialize_project(p, nums) for p in load_projects(db, settings.org_id)]


@router.get("/projects/{ident}", response_model=ProjectOut)
def get_project(ident: str, db: Session = Depends(get_db)):
    project = load_project(db, settings.org_id, ident)
    if not project:
        raise HTTPException(404, "Project not found")
    return serialize_project(project, project_numbers(db))


@router.post("/projects/{ident}/tasks", response_model=TaskOut)
def create_task(ident: str, body: CreateTaskIn, db: Session = Depends(get_db)):
    project = load_project(db, settings.org_id, ident)
    if not project:
        raise HTTPException(404, "Project not found")
    user = db.get(models.User, body.assignee_id)
    if not user:
        raise HTTPException(400, "Unknown assignee")

    parent = None
    if body.parent_task_id:
        parent = db.get(models.Task, body.parent_task_id)
        if not parent or parent.project_id != project.id:
            raise HTTPException(404, "Parent task not found")
        if parent.parent_id:
            raise HTTPException(400, "Subtasks cannot contain other subtasks")
        db.refresh(parent, attribute_names=["steps", "subtasks"])
        if parent.steps:
            raise HTTPException(400, "This task already has steps. Log more steps, or start a new task.")
        if body.template_id:
            raise HTTPException(400, "Templates can only be applied to top-level tasks")

    tpl = None
    if body.template_id:
        tpl = db.get(models.TaskTemplate, body.template_id)
        if not tpl or tpl.org_id != settings.org_id:
            raise HTTPException(404, "Template not found")

    task = models.Task(
        id=new_id("t"),
        project_id=project.id,
        title=body.title.strip() or (tpl.task_title if tpl else "") or "Untitled task",
        description=body.description or (tpl.task_description if tpl else ""),
        date=body.date,
        assignee_id=body.assignee_id,
        status="not-started",
        parent_id=parent.id if parent else None,
        position=len(parent.subtasks) if parent else 0,
    )
    db.add(task)
    db.flush()
    if tpl:
        for i, spec in enumerate(json.loads(tpl.steps_json or "[]")):
            db.add(
                models.Task(
                    id=new_id("t"),
                    project_id=project.id,
                    title=spec["title"],
                    description="",
                    date=body.date,
                    assignee_id=body.assignee_id,
                    status="not-started",
                    parent_id=task.id,
                    position=i,
                )
            )
    db.commit()
    project = load_project(db, settings.org_id, project.id)
    saved = next(t for t in project.tasks if t.id == task.id)
    return serialize_task(saved, project_numbers(db))
