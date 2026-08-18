from fastapi import APIRouter

from . import drafts, export, me, projects, tasks, templates, users

router = APIRouter()
router.include_router(projects.router)
router.include_router(tasks.router)
router.include_router(templates.router)
router.include_router(users.router)
router.include_router(me.router)
router.include_router(drafts.router)
router.include_router(export.router)
