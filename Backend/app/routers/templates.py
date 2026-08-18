import json

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session

from ..config import settings
from ..db import get_db
from .. import models
from ..schemas import CreateTemplateIn, TaskTemplateOut
from ..serialize import new_id, serialize_template

router = APIRouter()


def _org_templates(db: Session) -> list[models.TaskTemplate]:
    return (
        db.query(models.TaskTemplate)
        .filter(models.TaskTemplate.org_id == settings.org_id)
        .order_by(models.TaskTemplate.built_in.desc(), models.TaskTemplate.name)
        .all()
    )


@router.get("/templates", response_model=list[TaskTemplateOut])
def list_templates(db: Session = Depends(get_db)):
    return [serialize_template(t) for t in _org_templates(db)]


@router.post("/templates", response_model=TaskTemplateOut)
def create_template(body: CreateTemplateIn, db: Session = Depends(get_db)):
    steps = [{"tool": s.tool, "title": s.title.strip()} for s in body.steps if s.title.strip()]
    name = body.name.strip()
    if not name or not steps:
        raise HTTPException(400, "Name and at least one step are required")
    tpl = models.TaskTemplate(
        id=new_id("tpl"),
        org_id=settings.org_id,
        name=name,
        task_title=(body.task_title.strip() or name),
        task_description=body.task_description,
        steps_json=json.dumps(steps),
        built_in=False,
    )
    db.add(tpl)
    db.commit()
    db.refresh(tpl)
    return serialize_template(tpl)


@router.delete("/templates/{template_id}", status_code=204)
def delete_template(template_id: str, db: Session = Depends(get_db)):
    tpl = db.get(models.TaskTemplate, template_id)
    if not tpl or tpl.org_id != settings.org_id:
        raise HTTPException(404, "Template not found")
    if tpl.built_in:
        raise HTTPException(400, "Cannot delete a built-in template")
    db.delete(tpl)
    db.commit()
    return Response(status_code=204)
