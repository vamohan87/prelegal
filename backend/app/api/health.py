from fastapi import APIRouter, Request

from app.db import connect

router = APIRouter()


@router.get("/health")
def health(request: Request) -> dict[str, str]:
    """Report that the server is up and the database can be queried."""
    with connect(request.app.state.settings.database_path) as connection:
        connection.execute("SELECT 1 FROM users LIMIT 1")
    return {"status": "ok"}
