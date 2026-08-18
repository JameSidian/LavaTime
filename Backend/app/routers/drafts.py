from fastapi import APIRouter, HTTPException

router = APIRouter()


@router.post("/drafts/{draft_id}/confirm")
def confirm_draft(draft_id: str):
    raise HTTPException(status_code=501, detail="Draft confirm is Phase 1")


@router.post("/drafts/{draft_id}/dismiss")
def dismiss_draft(draft_id: str):
    raise HTTPException(status_code=501, detail="Draft dismiss is Phase 1")
