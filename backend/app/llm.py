"""Calls to the LLM: gpt-oss-120b through OpenRouter, with Cerebras as provider."""

import os
from typing import TypeVar

# Set before litellm is imported. Without these it loads any .env file it finds
# and downloads its price list.
os.environ.setdefault("LITELLM_MODE", "PRODUCTION")
os.environ.setdefault("LITELLM_LOCAL_MODEL_COST_MAP", "True")

from litellm import completion  # noqa: E402
from pydantic import BaseModel  # noqa: E402

MODEL = "openrouter/openai/gpt-oss-120b"
EXTRA_BODY = {"provider": {"order": ["cerebras"]}}
TIMEOUT_SECONDS = 25
# Bounds the cost of an answer. Without it OpenRouter reserves credit for the
# model's longest possible one, and refuses requests on a small balance.
MAX_TOKENS = 4000

Model = TypeVar("Model", bound=BaseModel)


class LLMError(Exception):
    """The model could not be reached or did not answer in the expected shape."""


def complete_structured(
    messages: list[dict[str, str]], response_model: type[Model], api_key: str
) -> Model:
    """Send the conversation and parse the reply into response_model."""
    try:
        response = completion(
            model=MODEL,
            messages=messages,
            response_format=response_model,
            reasoning_effort="low",
            max_tokens=MAX_TOKENS,
            extra_body=EXTRA_BODY,
            api_key=api_key,
            timeout=TIMEOUT_SECONDS,
        )
        return response_model.model_validate_json(response.choices[0].message.content)
    except Exception as error:  # litellm raises many unrelated exception types
        raise LLMError(str(error)) from error
