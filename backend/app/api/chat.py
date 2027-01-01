"""The AI chat that drafts a document.

Each request carries the whole state of the draft; every answered turn is then
saved for the signed-in user.
"""

import json
import logging
from datetime import date
from pathlib import Path
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field, field_validator

from app import drafting, saved
from app.auth import User, current_user
from app.db import database_path
from app.documents import Definition
from app.llm import LLMError, complete_structured

# Each request costs money, so its size is capped.
MAX_MESSAGES = 50
MAX_MESSAGE_LENGTH = 8000
MAX_VALUES_LENGTH = 20_000
MAX_SKIPPED = 200

logger = logging.getLogger("uvicorn.error")
router = APIRouter()


class Message(BaseModel):
    # No "system" role: the instructions are the server's alone.
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=MAX_MESSAGE_LENGTH)


class ChatRequest(BaseModel):
    messages: list[Message] = Field(min_length=1, max_length=MAX_MESSAGES)
    # The id of the document being drafted, if one has been chosen.
    document: str | None = None
    # What the user has given so far, across all documents.
    values: dict[str, str]
    skipped: list[str] = Field(default=[], max_length=MAX_SKIPPED)
    # The user's local date, which the server cannot know.
    today: date
    # The saved draft this turn belongs to; none on a conversation's first turn.
    draftId: str | None = Field(default=None, max_length=64)
    # The date the preview shows for "today", if a reopened draft keeps an old one.
    shownDate: date | None = None

    @field_validator("values")
    @classmethod
    def limit_size(cls, values: dict[str, str]) -> dict[str, str]:
        if len(json.dumps(values)) > MAX_VALUES_LENGTH:
            raise ValueError("values are too long")
        return values


class ChatResponse(BaseModel):
    reply: str
    document: str | None
    # "" empties a field.
    updates: list[drafting.Change]
    skipped: list[str]
    draftId: str


@router.post("/chat")
def chat(
    body: ChatRequest,
    request: Request,
    user: User = Depends(current_user),
    database: Path = Depends(database_path),
) -> ChatResponse:
    # A plain def, so the blocking call to the model runs in a worker thread.
    api_key = request.app.state.settings.openrouter_api_key
    if not api_key:
        raise HTTPException(503, "AI chat is not configured on this server.")
    documents: dict[str, Definition] = request.app.state.documents
    if body.document is not None and body.document not in documents:
        raise HTTPException(422, "Unknown document.")
    # Checked before the model is called, which costs money.
    if body.draftId and not saved.exists(database, user.id, body.draftId):
        raise HTTPException(404, saved.NOT_FOUND)

    history = [message.model_dump() for message in body.messages]
    skipped = set(body.skipped)

    def ask(document: Definition | None, just_chosen: bool = False):
        keys = document.labels() if document else {}
        values = {key: value for key, value in body.values.items() if key in keys}
        prompt = drafting.system_prompt(
            documents, document, values, skipped, body.today, just_chosen, body.shownDate
        )
        messages = [{"role": "system", "content": prompt}, *history]
        model = drafting.turn_model(document, list(documents))
        try:
            return complete_structured(messages, model, api_key)
        except LLMError:
            logger.exception("The AI request failed")
            raise HTTPException(502, "The AI service failed. Please try again.") from None

    document = documents[body.document] if body.document else None
    turn = ask(document)
    switched = (
        not turn.unsupported and turn.document is not None and turn.document != body.document
    )
    if switched:
        # Asked again with the new document's fields, so that values the user has
        # already mentioned are picked up.
        document = documents[turn.document]
        turn = ask(document, just_chosen=True)

    changes, rejected = drafting.clean(document, turn) if document else ({}, [])
    values = {**body.values, **changes}
    latest = next((m.content for m in reversed(body.messages) if m.role == "user"), "")
    if document and drafting.allows_skipping(latest):
        skipped |= set(turn.skip)
    skipped -= {key for key, value in changes.items() if value}

    if turn.unsupported and not switched:
        suggestion = documents.get(turn.document) if turn.document != body.document else None
        reply = drafting.offer(turn.reply, turn.question, suggestion, documents)
    else:
        note = drafting.roles_note(document, values) if switched and body.document else ""
        reply = drafting.follow_up(
            turn.reply,
            turn.question,
            document,
            values,
            skipped,
            rejected,
            note,
        )

    draft_id = saved.save_turn(
        database,
        user.id,
        body.draftId,
        history=history,
        reply=reply,
        document=document.id if document else None,
        values=values,
        skipped=sorted(skipped),
        shown_date=body.shownDate or body.today,
    )

    return ChatResponse(
        draftId=draft_id,
        reply=reply,
        document=document.id if document else None,
        updates=[drafting.Change(field=key, value=value) for key, value in changes.items()],
        skipped=sorted(skipped),
    )
