from . import models


def status_from_steps(steps: list[models.Step]) -> str:
    if not steps or all(s.completed_at is None for s in steps):
        return "not-started"
    if all(s.completed_at is not None for s in steps):
        return "complete"
    return "in-progress"


def status_from_children(children: list[models.Task]) -> str:
    if not children or all(c.status == "not-started" for c in children):
        return "not-started"
    if all(c.status == "complete" for c in children):
        return "complete"
    return "in-progress"


def sync_task_status(task: models.Task) -> None:
    children = list(task.subtasks or [])
    if children:
        task.status = status_from_children(children)
    else:
        task.status = status_from_steps(list(task.steps))


def sync_task_tree(task: models.Task) -> None:
    """Sync this task, then its parent container if it has one."""
    sync_task_status(task)
    parent = task.parent
    if parent is None:
        return
    for child in parent.subtasks or []:
        if child.id == task.id:
            child.status = task.status
    sync_task_status(parent)
