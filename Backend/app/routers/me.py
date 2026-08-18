from datetime import date, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..config import settings
from ..db import get_db
from ..schemas import MyWorkGroup
from ..serialize import load_projects, project_numbers, serialize_project, serialize_task

router = APIRouter()


def _in_range(task_date: date, date_range: str | None) -> bool:
    if not date_range or date_range == "all":
        return True
    today = date.today()
    if date_range == "this-week":
        start = today - timedelta(days=today.weekday())
        end = start + timedelta(days=7)
        return start <= task_date < end
    if date_range == "this-month":
        return task_date.year == today.year and task_date.month == today.month
    if date_range == "earlier":
        return (task_date.year, task_date.month) < (today.year, today.month)
    return True


def _uses_tool(task, tool: str) -> bool:
    if any(s.tool == tool for s in task.steps):
        return True
    return any(_uses_tool(child, tool) for child in (task.subtasks or []))


@router.get("/me/tasks", response_model=list[MyWorkGroup])
def my_tasks(
    q: str | None = None,
    project: str | None = None,
    tool: str | None = None,
    date_range: str | None = None,
    db: Session = Depends(get_db),
):
    nums = project_numbers(db)
    groups: list[MyWorkGroup] = []
    for p in load_projects(db, settings.org_id):
        mine = [t for t in p.tasks if t.assignee_id == settings.current_user_id and not t.parent_id]
        shown = []
        for t in mine:
            hay = f"{t.title} {t.description} {p.name} {p.number}".lower()
            if q and q.lower() not in hay:
                continue
            if project and project not in ("all", p.number, p.id):
                continue
            if tool and not _uses_tool(t, tool):
                continue
            if not _in_range(t.date, date_range):
                continue
            shown.append(t)
        if shown:
            groups.append(
                MyWorkGroup(
                    project=serialize_project(p, nums),
                    tasks=[serialize_task(t, nums) for t in shown],
                )
            )
    return groups


def _walk_tasks(task):
    yield task
    for child in task.subtasks or []:
        yield from _walk_tasks(child)


@router.get("/me/reviews", response_model=list[MyWorkGroup])
def my_reviews(db: Session = Depends(get_db)):
    nums = project_numbers(db)
    groups: list[MyWorkGroup] = []
    for p in load_projects(db, settings.org_id):
        shown = []
        roots = [t for t in p.tasks if not t.parent_id]
        for root in roots:
            for t in _walk_tasks(root):
                if t.reviewer_id == settings.current_user_id and t.review_status == "pending":
                    shown.append(t)
        if shown:
            groups.append(
                MyWorkGroup(
                    project=serialize_project(p, nums),
                    tasks=[serialize_task(t, nums) for t in shown],
                )
            )
    return groups
