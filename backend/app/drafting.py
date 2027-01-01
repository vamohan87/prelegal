"""What the AI is asked to return, what it is told, and the checks on its answer."""

import re
from datetime import date
from typing import Literal

from pydantic import BaseModel, create_model

from app.documents import Definition, Field


class Change(BaseModel):
    field: str
    value: str


# Every field is required, as Structured Outputs expects.
class Selection(BaseModel):
    """The model's answer while no document has been chosen."""

    # The document to switch to, or the closest one when unsupported.
    document: str | None
    unsupported: bool
    reply: str
    # The follow-up question, kept apart so that the model does not forget it.
    question: str


class Turn(BaseModel):
    """The model's answer while a document is being filled in."""

    # The values come first so that the reply is written after them.
    updates: list[Change]
    clear: list[str]
    skip: list[str]
    document: str | None
    unsupported: bool
    reply: str
    question: str


def turn_model(document: Definition | None, ids: list[str]) -> type[BaseModel]:
    """The answer's schema, limited to this document's keys and the known ids."""
    document_id = (Literal[tuple(ids)] | None, ...)
    if document is None:
        return create_model("SelectionAnswer", __base__=Selection, document=document_id)

    key = Literal[tuple(document.labels())]
    change = create_model("FieldChange", __base__=Change, field=(key, ...))
    return create_model(
        "TurnAnswer",
        __base__=Turn,
        updates=(list[change], ...),
        clear=(list[key], ...),
        skip=(list[key], ...),
        document=document_id,
    )


INTRO = """\
You help a user draft a legal agreement from Common Paper templates by chatting
with them. Their document preview updates from the values you return.
"""

COMMON_RULES = """\
- If the user wants a kind of agreement that is not in the list, set unsupported
  to true and set document to the id of the closest one in the list. Say that
  you cannot draft what they asked for, name the closest one and say how it
  differs. For example, for an employment contract the closest may be the
  Professional Services Agreement, for a consultant. Leave document null only
  if the request is not for a legal agreement at all. Do not switch to it until
  they agree.
- When they agree to your suggestion, such as by saying "yes", set unsupported
  to false and document to its id. That is not an unsupported request.
- If what the user says is ambiguous or incomplete, do not guess: ask.
- Whenever you need more information, ask a follow-up question. Put it in
  question, and put everything else in reply. question is empty only when
  nothing at all is left to ask.
- You may explain what a term means, but you do not give legal advice.
- Reply in plain text, without markdown.
"""

SELECT_RULES = """\
Rules:
- No document has been chosen yet. Set document to the id of the one the user
  wants as soon as that is clear. Otherwise set it to null and ask what they
  need. If they ask what you can draft, list the titles.
"""

FILL_RULES = """\
Rules:
- First, compare everything the user has said, above all the latest message,
  with the current values. Every value given but not yet current goes in
  updates, even a one-word answer to your question such as "Delaware". Saying
  in reply that you recorded something does not record it.
- In updates, give only values the user has stated or agreed to in this
  conversation. Never invent names or addresses. A value is never a placeholder
  such as "Provider Co" or a request such as "please provide the state": leave
  out whatever the user has not given.
- When the user accepts a suggested default, put that value in updates.
- To empty a field because the user asks to remove it, list it in clear.
- skip is empty unless the user's latest message asks to leave something blank,
  decide later or "skip". Then list only the blanks they meant, which are usually
  those you just asked about. Only "skip the rest" or similar lists every blank.
  If they say a blank does not apply, set its value to "Not applicable".
- Work out relative dates from today's date.
- Ask about at most two blanks or unconfirmed defaults at a time, even if many
  are open. Do not ask again about skipped fields. Say the document is ready to
  download only once none are left.
- document stays null unless the user wants a different document, or agrees to
  one you suggested. Then set it to that id.
- Party details carry over between documents by position. After a change of
  document, check with the user which company has which role.
- Signatures and signing dates are filled in by hand later; do not ask for them.
"""


def _field_line(key: str, label: str, values: dict, skipped: set, field: Field | None, today: date) -> str:
    line = f"- {key} ({label})"
    if field:
        line += f": {field.help}"
    if values.get(key):
        return f"{line}. Current value: {values[key]!r}"
    if key in skipped:
        return f"{line}. Skipped by the user."
    if field and field.default:
        default = today.isoformat() if field.default == "$today" else field.default
        return f"{line}. Unconfirmed default: {default!r}"
    if field and field.optional:
        return f"{line}. Optional, blank."
    return f"{line}. Blank."


def system_prompt(
    documents: dict[str, Definition],
    document: Definition | None,
    values: dict[str, str],
    skipped: set[str],
    today: date,
    just_chosen: bool = False,
    shown_date: date | None = None,
) -> str:
    catalog = "\n".join(
        f"- {item.id}: {item.title}. {item.description}" for item in documents.values()
    )
    sections = [INTRO, f"Documents you can draft:\n{catalog}\n"]
    if document is None:
        sections.append(SELECT_RULES + COMMON_RULES)
    else:
        fields = {field.key: field for field in document.fields}
        lines = "\n".join(
            _field_line(key, label, values, skipped, fields.get(key), shown_date or today)
            for key, label in document.labels().items()
        )
        first, second = document.roles
        sections.append(
            f"You are filling in the {document.title} (id {document.id}).\n"
            f"party1 is the {first} and party2 is the {second}.\n\nFields:\n{lines}\n"
        )
        sections.append(FILL_RULES + COMMON_RULES)
        if just_chosen:
            sections.append(
                "This document has only just been chosen, so nothing said earlier is "
                "recorded in its fields yet. Put every value the user has already "
                "given into updates now.\n"
            )
    sections.append(f"Today's date is {today.isoformat()} ({today:%A}).")
    return "\n".join(sections)


def _is_date(text: str) -> bool:
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", text):
        return False
    try:
        # The preview leaves years before 1000 blank.
        return date.fromisoformat(text).year >= 1000
    except ValueError:
        return False


def _checked(field: Field | None, value: str) -> str | None:
    """The value as the document can show it, or None if it cannot."""
    if field is None or field.type == "text":
        return value
    if field.type == "date":
        return value if _is_date(value) or value == "Not applicable" else None
    if field.type == "years":
        return value if re.fullmatch(r"[1-9]\d{0,2}", value) else None
    allowed = {option.value for option in field.options}
    return value.lower() if value.lower() in allowed else None


def clean(document: Definition, turn: Turn) -> tuple[dict[str, str], list[str]]:
    """The changes to make, "" meaning empty the field, and the labels rejected."""
    fields = {field.key: field for field in document.fields}
    changes = dict.fromkeys(turn.clear, "")
    rejected = []
    for change in turn.updates:
        # A blank changes nothing: emptying a field takes an entry in clear.
        value = change.value.strip()
        if not value:
            continue
        field = fields.get(change.field)
        checked = _checked(field, value)
        if checked is None:
            rejected.append(field.label)
        else:
            changes[change.field] = checked

    # Setting a field such as a number of years also picks its option.
    for key, value in list(changes.items()):
        if value and key in fields:
            for choice, option in fields[key].selects.items():
                changes.setdefault(choice, option)
    return changes, rejected


def outstanding(
    document: Definition, values: dict[str, str], skipped: set[str]
) -> list[str]:
    """Questions for the blanks still open. A default stays open until confirmed."""
    fields = {field.key: field for field in document.fields}
    questions = []
    for key, question in document.questions():
        if values.get(key) or key in skipped:
            continue
        # A number of years is not needed if another option was chosen.
        selects = fields[key].selects if key in fields else {}
        if any(values.get(choice) not in (None, "", option) for choice, option in selects.items()):
            continue
        questions.append(question)
    return questions


# Words with which a user leaves a blank for later.
SKIP_WORDS = re.compile(
    r"^\s*next\b|\bnext (one|question)\b|"
    r"\b(skip|tbd|tba|afterwards|move on|come back|not relevant"
    r"|to be (decided|determined|confirmed)|later|blank|leave|omit|ignore|pass|none|n/?a|without|no idea"
    r"|not (sure|needed|now|yet|applicable|required)|do(es)?n['’]?t (know|need|have|apply))\b",
    re.IGNORECASE,
)


def allows_skipping(message: str) -> bool:
    """The model sometimes skips blanks unasked, so its skips need these words."""
    return SKIP_WORDS.search(message) is not None


def _asks(text: str) -> bool:
    request = r"\bplease (provide|tell|give|share|confirm|specify|let me know)\b"
    return "?" in text or re.search(request, text, re.IGNORECASE) is not None


def _join(*parts: str) -> str:
    return "\n\n".join(part for part in parts if part)


def follow_up(
    reply: str,
    question: str,
    document: Definition | None,
    values: dict[str, str],
    skipped: set[str],
    rejected: list[str],
    note: str = "",
) -> str:
    """The text to show, with a question added if one is needed and missing."""
    reply, question = _join(reply.strip(), note), question.strip()
    if question and question in reply:
        question = ""
    if rejected:
        # Otherwise the reply claims a change that the preview does not show.
        names = " or ".join(rejected)
        return _join(reply, f"I could not apply the {names}. Could you give it again?")

    text = _join(reply, question)
    if document is None:
        return text if _asks(text) else _join(text, "Which document would you like to draft?")
    remaining = outstanding(document, values, skipped)
    if remaining and not _asks(text):
        return _join(text, f"{remaining[0]} You can also say skip.")
    return text or "Your document is ready to download. Would you like to change anything?"


def offer(
    reply: str, question: str, suggestion: Definition | None, documents: dict[str, Definition]
) -> str:
    """The answer to a request for a document that cannot be drafted."""
    text = _join(reply.strip(), question.strip())
    named = any(document.title.lower() in text.lower() for document in documents.values())
    if suggestion is None and not named:
        titles = ", ".join(document.title for document in documents.values())
        return _join(text, f"I can draft: {titles}. Which of these is closest to what you need?")
    if suggestion and suggestion.title.lower() not in text.lower():
        text = _join(text, f"I can't draft that. The closest I can offer is the {suggestion.title}.")
    return text if _asks(text) else _join(text, "Would you like to draft that instead?")


def roles_note(document: Definition, values: dict[str, str]) -> str:
    """Says which company took which role after a change of document."""
    parties = [
        f"{company} as {role}"
        for number, role in enumerate(document.roles, start=1)
        if (company := values.get(f"party{number}.company"))
    ]
    if not parties:
        return ""
    return f"I have kept your party details: {' and '.join(parties)}. Tell me if that is wrong."
