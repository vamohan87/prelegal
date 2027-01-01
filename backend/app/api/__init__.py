"""Routes under /api. Add one module per feature and include its router here."""

from fastapi import APIRouter

from app.api import auth, chat, drafts, health

router = APIRouter(prefix="/api")
router.include_router(auth.router)
router.include_router(chat.router)
router.include_router(drafts.router)
router.include_router(health.router)
