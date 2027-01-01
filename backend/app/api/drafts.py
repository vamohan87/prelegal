"""The signed-in user's saved documents. The chat creates and updates them."""

from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException

from app import saved
from app.auth import User, current_user
from app.db import database_path

router = APIRouter(prefix="/drafts")


@router.get("")
def list_drafts(
    user: User = Depends(current_user), database: Path = Depends(database_path)
) -> list[saved.Summary]:
    return saved.list_for(database, user.id)


@router.get("/{draft_id}")
def get_draft(
    draft_id: str,
    user: User = Depends(current_user),
    database: Path = Depends(database_path),
) -> saved.Saved:
    draft = saved.load(database, user.id, draft_id)
    if not draft:
        raise HTTPException(404, saved.NOT_FOUND)
    return draft


@router.delete("/{draft_id}", status_code=204)
def delete_draft(
    draft_id: str,
    user: User = Depends(current_user),
    database: Path = Depends(database_path),
) -> None:
    if not saved.delete(database, user.id, draft_id):
        raise HTTPException(404, saved.NOT_FOUND)
