from __future__ import annotations

import json
from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..config import settings
from ..db import get_db
from .. import models
from ..schemas import ExportConfigOut, ExportTimesheetIn, TimesheetRowOut
from ..serialize import load_projects

router = APIRouter()

SYSTEM_PROMPT = """You write timesheet descriptions for a structural engineer.
For each task, write ONE professional sentence of at most 120 characters.
Cover what was done and the key decision if one exists. Do not mention tool names unless they matter.
Return JSON: {"descriptions": ["...", "..."]} with one string per task, in the same order."""


def _hours(task: models.Task) -> float:
    own = sum(s.time_spent_hrs or 0 for s in task.steps)
    kids = sum(_hours(c) for c in (task.subtasks or []))
    return round(own + kids, 2)


def _leaves(task: models.Task) -> list[models.Task]:
    children = list(task.subtasks or [])
    if children:
        out: list[models.Task] = []
        for child in children:
            out.extend(_leaves(child))
        return out
    return [task]


def _fallback_description(task: models.Task) -> str:
    parts: list[str] = []
    if task.title:
        parts.append(task.title.strip())
    for step in sorted(task.steps, key=lambda s: (s.position, s.timestamp, s.id)):
        bits = [b for b in (step.title, step.reasoning, step.summary, step.things_changed) if b and b.strip()]
        if bits:
            parts.append(" — ".join(bits))
    text = ". ".join(parts).replace("\n", " ")
    while "  " in text:
        text = text.replace("  ", " ")
    return text[:200].strip() or task.title or "Engineering work"


def _task_prompt_block(index: int, project: models.Project, task: models.Task) -> str:
    lines = [
        f"{index}. Project {project.number} — {task.title}",
        f"   Hours: {_hours(task)}",
    ]
    if task.description:
        lines.append(f"   Task notes: {task.description.strip()}")
    for step in sorted(task.steps, key=lambda s: (s.position, s.timestamp, s.id)):
        extra = []
        if step.reasoning:
            extra.append(f"reasoning: {step.reasoning.strip()}")
        if step.summary:
            extra.append(f"what happened: {step.summary.strip()}")
        if step.things_changed:
            extra.append(f"changed: {step.things_changed.strip()}")
        suffix = f" ({'; '.join(extra)})" if extra else ""
        lines.append(f"   - {step.tool}: {step.title}{suffix}")
    return "\n".join(lines)


def _llm_descriptions(items: list[tuple[models.Project, models.Task]]) -> list[str] | None:
    if not settings.openai_api_key:
        return None
    try:
        from openai import OpenAI
    except ImportError:
        return None

    user_blocks = [_task_prompt_block(i + 1, p, t) for i, (p, t) in enumerate(items)]
    client = OpenAI(api_key=settings.openai_api_key)
    try:
        response = client.chat.completions.create(
            model="gpt-4o-mini",
            temperature=0.3,
            response_format={"type": "json_object"},
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": "Tasks:\n\n" + "\n\n".join(user_blocks)},
            ],
        )
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(502, f"OpenAI request failed: {exc}") from exc

    raw = response.choices[0].message.content or "{}"
    try:
        parsed = json.loads(raw)
        descriptions = parsed.get("descriptions")
        if not isinstance(descriptions, list) or len(descriptions) != len(items):
            return None
        return [str(d).strip()[:200] for d in descriptions]
    except json.JSONDecodeError:
        return None


@router.get("/export/config", response_model=ExportConfigOut)
def export_config():
    return ExportConfigOut(
        timesheet_path=settings.timesheet_path,
        has_openai_key=bool(settings.openai_api_key),
    )


@router.post("/export/timesheet", response_model=list[TimesheetRowOut])
def export_timesheet(body: ExportTimesheetIn, db: Session = Depends(get_db)):
    target = body.date or date.today()
    items: list[tuple[models.Project, models.Task]] = []
    for project in load_projects(db, settings.org_id):
        for task in project.tasks:
            if task.parent_id:
                continue
            if task.assignee_id != settings.current_user_id:
                continue
            for leaf in _leaves(task):
                if leaf.date != target:
                    continue
                if leaf.assignee_id != settings.current_user_id:
                    continue
                items.append((project, leaf))

    items.sort(key=lambda pair: (pair[0].number, pair[1].title))
    if not items:
        return []

    descriptions = _llm_descriptions(items)
    rows: list[TimesheetRowOut] = []
    for i, (project, task) in enumerate(items):
        desc = descriptions[i] if descriptions else _fallback_description(task)
        rows.append(
            TimesheetRowOut(
                project=project.number,
                date=task.date,
                time_hrs=_hours(task),
                description=desc,
            )
        )
    return rows
