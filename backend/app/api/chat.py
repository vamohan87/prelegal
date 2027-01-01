"""The AI chat that fills in a document. It keeps no state between requests."""

import json
import logging
from datetime import date
from typing import Any, Literal

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field, field_validator

from app.llm import LLMError, complete_structured
from app.nda import NdaTurn, NdaUpdates, clean, system_prompt

# Each request costs money, so its size is capped.
MAX_MESSAGES = 50
MAX_MESSAGE_LENGTH = 8000
MAX_FIELDS_LENGTH = 20_000

logger = logging.getLogger("uvicorn.error")
router = APIRouter()


class Message(BaseModel):
    # No "system" role: the instructions are the server's alone.
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=MAX_MESSAGE_LENGTH)


class ChatRequest(BaseModel):
    messages: list[Message] = Field(min_length=1, max_length=MAX_MESSAGES)
    fields: dict[str, Any]
    # The user's local date, which the server cannot know.
    today: date

    @field_validator("fields")
    @classmethod
    def limit_size(cls, fields: dict[str, Any]) -> dict[str, Any]:
        if len(json.dumps(fields)) > MAX_FIELDS_LENGTH:
            raise ValueError("fields are too long")
        return fields


class ChatResponse(BaseModel):
    reply: str
    updates: NdaUpdates


@router.post("/chat")
def chat(body: ChatRequest, request: Request) -> ChatResponse:
    # A plain def, so the blocking call to the model runs in a worker thread.
    api_key = request.app.state.settings.openrouter_api_key
    if not api_key:
        raise HTTPException(503, "AI chat is not configured on this server.")

    messages = [
        {"role": "system", "content": system_prompt(json.dumps(body.fields), body.today)},
        *(message.model_dump() for message in body.messages),
    ]
    try:
        turn = complete_structured(messages, NdaTurn, api_key)
    except LLMError:
        logger.exception("The AI request failed")
        raise HTTPException(502, "The AI service failed. Please try again.") from None

    updates, rejected = clean(turn.updates)
    # An empty reply would be rejected when the client sends it back as history.
    reply = turn.reply.strip() or "Please check the preview, or tell me more."
    if rejected:
        # Otherwise the reply claims a change that the preview does not show.
        reply += f"\n\nI could not apply the {' or '.join(rejected)}. Please give it again."
    return ChatResponse(reply=reply, updates=updates)
