"""Routes under /api. Add one module per feature and include its router here."""

from fastapi import APIRouter

from app.api import health

router = APIRouter(prefix="/api")
router.include_router(health.router)
