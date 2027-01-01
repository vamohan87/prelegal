"""Saved documents. Every query is limited to the user who owns them."""

import json
import uuid
from datetime import date
from pathlib import Path

from pydantic import BaseModel

from app.db import connect

NOT_FOUND = "This saved document no longer exists."
NOW = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')"


class Summary(BaseModel):
    id: str
    document: str | None
    values: dict[str, str]
    updatedAt: str


class Saved(Summary):
    skipped: list[str]
    messages: list[dict[str, str]]
    shownDate: date


def exists(database: Path, user_id: int, draft_id: str) -> bool:
    with connect(database) as connection:
        return (
            connection.execute(
                "SELECT 1 FROM drafts WHERE id = ? AND user_id = ?", (draft_id, user_id)
            ).fetchone()
            is not None
        )


def save_turn(
    database: Path,
    user_id: int,
    draft_id: str | None,
    *,
    history: list[dict[str, str]],
    reply: str,
    document: str | None,
    values: dict[str, str],
    skipped: list[str],
    shown_date: date,
) -> str:
    """Record a turn of the chat, creating the draft on its first. Returns its id.

    A later turn appends only the latest message and the reply, because the
    history sent by the browser is cut short in a long conversation. A draft
    deleted in the meantime stays deleted.
    """
    answer = {"role": "assistant", "content": reply}
    state = (document, json.dumps(values), json.dumps(skipped), shown_date.isoformat())
    with connect(database) as connection:
        if draft_id is None:
            draft_id = uuid.uuid4().hex
            connection.execute(
                "INSERT INTO drafts (id, user_id, document, field_values, skipped,"
                f" shown_date, messages, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, {NOW})",
                (draft_id, user_id, *state, json.dumps([*history, answer])),
            )
        else:
            connection.execute(
                "UPDATE drafts SET document = ?, field_values = ?, skipped = ?,"
                " shown_date = ?, messages ="
                " json_insert(messages, '$[#]', json(?), '$[#]', json(?)),"
                f" updated_at = {NOW} WHERE id = ? AND user_id = ?",
                (*state, json.dumps(history[-1]), json.dumps(answer), draft_id, user_id),
            )
    return draft_id


def list_for(database: Path, user_id: int) -> list[Summary]:
    """The user's drafts, the latest first."""
    with connect(database) as connection:
        rows = connection.execute(
            "SELECT id, document, field_values, updated_at FROM drafts"
            " WHERE user_id = ? ORDER BY updated_at DESC, rowid DESC",
            (user_id,),
        ).fetchall()
    return [
        Summary(id=id, document=document, values=json.loads(values), updatedAt=updated)
        for id, document, values, updated in rows
    ]


def load(database: Path, user_id: int, draft_id: str) -> Saved | None:
    with connect(database) as connection:
        row = connection.execute(
            "SELECT document, field_values, updated_at, skipped, messages, shown_date"
            " FROM drafts WHERE id = ? AND user_id = ?",
            (draft_id, user_id),
        ).fetchone()
    if not row:
        return None
    document, values, updated, skipped, messages, shown_date = row
    return Saved(
        id=draft_id,
        document=document,
        values=json.loads(values),
        updatedAt=updated,
        skipped=json.loads(skipped),
        messages=json.loads(messages),
        shownDate=shown_date,
    )


def delete(database: Path, user_id: int, draft_id: str) -> bool:
    with connect(database) as connection:
        cursor = connection.execute(
            "DELETE FROM drafts WHERE id = ? AND user_id = ?", (draft_id, user_id)
        )
        return cursor.rowcount > 0
