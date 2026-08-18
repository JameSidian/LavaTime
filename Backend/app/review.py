from datetime import datetime

from . import models
from .config import settings
from .serialize import new_id


def log_review_event(
    task: models.Task,
    event_type: str,
    note: str | None = None,
    at: datetime | None = None,
) -> models.ReviewEvent:
    event = models.ReviewEvent(
        id=new_id("re"),
        task_id=task.id,
        actor_id=settings.current_user_id,
        event_type=event_type,
        note=note,
        created_at=at or datetime.now(),
    )
    task.review_events.append(event)
    return event


def reset_review_if_stale(task: models.Task) -> None:
    if task.review_status != "approved":
        return
    task.review_status = "none"
    task.review_requested_at = None
    task.review_decided_at = None
    log_review_event(task, "reset")


def cascade_approve(task: models.Task, decided_at: datetime) -> None:
    for child in task.subtasks or []:
        child.review_status = "approved"
        child.review_decided_at = decided_at
        cascade_approve(child, decided_at)
