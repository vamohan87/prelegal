"""Routes under /api. Add one module per feature and include its router here."""

from fastapi import APIRouter

from app.api import chat, health

router = APIRouter(prefix="/api")
router.include_router(chat.router)
router.include_router(health.router)
