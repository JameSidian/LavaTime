from __future__ import annotations

from datetime import date, datetime
from datetime import date as Date

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel


class CamelModel(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        from_attributes=True,
    )


class UserOut(CamelModel):
    id: str
    name: str
    email: str
    initials: str
    color: str
    role: str
    title: str = ""


class StepReferenceOut(CamelModel):
    label: str
    path: str


class StepOut(CamelModel):
    id: str
    task_id: str
    tool: str
    timestamp: datetime
    title: str
    file_path: str | None = None
    summary: str | None = None
    reasoning: str | None = None
    time_spent_hrs: float | None = None
    things_changed: str | None = None
    correspondence: str | None = None
    screenshot_name: str | None = Field(default=None, validation_alias="screenshot_url")
    similar_projects: list[str] = []
    created_via: str = "manual"
    references: list[StepReferenceOut] = []
    completed_at: datetime | None = None


class TaskOut(CamelModel):
    id: str
    project_id: str
    title: str
    description: str
    date: date
    assignee_id: str
    status: str
    parent_id: str | None = None
    reviewer_id: str | None = None
    review_status: str = "none"
    review_requested_at: datetime | None = None
    review_decided_at: datetime | None = None
    steps: list[StepOut] = []
    subtasks: list[TaskOut] = []


class ProjectOut(CamelModel):
    id: str
    number: str
    name: str
    client: str
    status: str
    tasks: list[TaskOut] = []


class CreateTaskIn(CamelModel):
    title: str
    description: str = ""
    date: date
    assignee_id: str
    project_id: str | None = None
    template_id: str | None = None
    parent_task_id: str | None = None


class UpdateTaskIn(CamelModel):
    status: str | None = None
    assignee_id: str | None = None


class ReorderSubtasksIn(CamelModel):
    ordered_ids: list[str]


class RequestReviewIn(CamelModel):
    reviewer_id: str


class DecideReviewIn(CamelModel):
    decision: str
    note: str | None = None


class ReviewEventOut(CamelModel):
    id: str
    task_id: str
    actor_id: str
    event_type: str
    note: str | None = None
    created_at: datetime


class CreateStepIn(CamelModel):
    task_id: str | None = None
    tool: str
    title: str
    timestamp: datetime | None = None
    file_path: str | None = None
    summary: str | None = None
    reasoning: str | None = None
    time_spent_hrs: float | None = None
    things_changed: str | None = None
    correspondence: str | None = None
    screenshot_name: str | None = None
    similar_projects: list[str] = []
    references: list[StepReferenceOut] = []
    completed_at: datetime | None = None


class UpdateStepIn(CamelModel):
    tool: str | None = None
    title: str | None = None
    file_path: str | None = None
    summary: str | None = None
    reasoning: str | None = None
    time_spent_hrs: float | None = None
    things_changed: str | None = None
    correspondence: str | None = None
    screenshot_name: str | None = None
    similar_projects: list[str] | None = None
    references: list[StepReferenceOut] | None = None
    completed_at: datetime | None = None


class TemplateStepIn(CamelModel):
    tool: str
    title: str


class TaskTemplateOut(CamelModel):
    id: str
    name: str
    task_title: str
    task_description: str
    steps: list[TemplateStepIn]
    built_in: bool = False


class CreateTemplateIn(CamelModel):
    name: str
    task_title: str = ""
    task_description: str = ""
    steps: list[TemplateStepIn] = []


class MyWorkGroup(CamelModel):
    project: ProjectOut
    tasks: list[TaskOut]


class ExportTimesheetIn(CamelModel):
    date: Date | None = None


class TimesheetRowOut(CamelModel):
    project: str
    date: Date
    time_hrs: float
    description: str


class ExportConfigOut(CamelModel):
    timesheet_path: str
    has_openai_key: bool = False


TaskOut.model_rebuild()
