"""What the AI needs to fill in a Mutual NDA.

The field names mirror NdaValues in frontend/src/lib/nda.ts.
"""

import re
from datetime import date
from typing import Literal

from pydantic import BaseModel


class PartyUpdate(BaseModel):
    company: str | None
    name: str | None
    title: str | None
    address: str | None


# The text fields that may be emptied again.
ClearableField = Literal[
    "purpose",
    "effectiveDate",
    "governingLaw",
    "jurisdiction",
    "modifications",
    "party1.company",
    "party1.name",
    "party1.title",
    "party1.address",
    "party2.company",
    "party2.name",
    "party2.title",
    "party2.address",
]


# Every field is required, as Structured Outputs expects. null means "leave
# unchanged", and so does a blank, so emptying a field takes an entry in clear.
class NdaUpdates(BaseModel):
    purpose: str | None
    effectiveDate: str | None
    mndaTerm: Literal["expires", "until-terminated"] | None
    mndaTermYears: str | None
    confidentialityTerm: Literal["years", "perpetuity"] | None
    confidentialityYears: str | None
    governingLaw: str | None
    jurisdiction: str | None
    modifications: str | None
    # Named rather than a list, so that a change cannot land on the wrong party.
    party1: PartyUpdate | None
    party2: PartyUpdate | None
    clear: list[ClearableField]


class NdaTurn(BaseModel):
    # updates comes first so that the reply is written after the values.
    updates: NdaUpdates
    reply: str


INSTRUCTIONS = """\
You help a user fill in a Common Paper Mutual Non-Disclosure Agreement (MNDA) by
chatting with them. Their document preview updates from the values you return.

Fields:
- purpose: how confidential information may be used.
- effectiveDate: when the MNDA starts, as YYYY-MM-DD.
- mndaTerm: "expires" after mndaTermYears, or "until-terminated".
- mndaTermYears: whole number of years, such as "2".
- confidentialityTerm: "years" (confidentialityYears) or "perpetuity".
- confidentialityYears: whole number of years, such as "3".
- governingLaw: the US state whose law applies, such as "Delaware".
- jurisdiction: where disputes are heard, such as "courts located in New Castle, DE".
- modifications: changes to the standard terms. Optional.
- party1 and party2: each party's company, signer name, signer title and notice
  address (email or postal). They are parties[0] and parties[1] below.

Rules:
- In updates, give only values the user has stated or agreed to in this
  conversation. Use null for everything else. Never invent names or addresses.
- Write every value you say you have recorded into updates in the same answer.
- modifications is the complete new text, not just the addition.
- To empty a field because the user asks to remove it or leave it blank, list it
  in clear. Otherwise clear is an empty list.
- The current values include unconfirmed defaults (purpose, one-year terms, and
  today's date as the effective date). Ask the user to confirm them.
- Work out relative dates from today's date.
- Ask one or two short questions at a time about what is still blank or
  unconfirmed. Say the document is ready to download only once nothing is blank
  and the user has confirmed or changed the purpose and other defaults.
- Signatures and signing dates are filled in by hand later; do not ask for them.
- You may explain what a term means, but you do not give legal advice.
- Only the Mutual NDA is available for now. Say so if asked for another document.
- Reply in plain text, without markdown.
"""


def system_prompt(values: str, today: date) -> str:
    """values is the document's current state as JSON."""
    return (
        f"{INSTRUCTIONS}\n"
        f"Today's date is {today.isoformat()} ({today:%A}).\n"
        f"Current values:\n{values}"
    )


def _is_date(text: str) -> bool:
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", text):
        return False
    try:
        # The preview leaves years before 1000 blank.
        return date.fromisoformat(text).year >= 1000
    except ValueError:
        return False


def _is_years(text: str) -> bool:
    return re.fullmatch(r"[1-9]\d{0,2}", text) is not None


def _strip(fields: dict) -> dict:
    """Strip text, turning blanks into None so that they change nothing."""
    return {
        key: (value.strip() or None) if isinstance(value, str) else value
        for key, value in fields.items()
    }


def clean(updates: NdaUpdates) -> tuple[NdaUpdates, list[str]]:
    """Drop values the document cannot show. Returns the names of those dropped."""
    fields = _strip(updates.model_dump())
    for key in ("party1", "party2"):
        if fields[key]:
            fields[key] = _strip(fields[key])

    rejected = []
    for key, is_valid, label in (
        ("effectiveDate", _is_date, "effective date"),
        ("mndaTermYears", _is_years, "MNDA term in years"),
        ("confidentialityYears", _is_years, "confidentiality period in years"),
    ):
        if fields[key] is not None and not is_valid(fields[key]):
            fields[key] = None
            rejected.append(label)

    # A number of years also picks the option it belongs to.
    if fields["mndaTermYears"] and not fields["mndaTerm"]:
        fields["mndaTerm"] = "expires"
    if fields["confidentialityYears"] and not fields["confidentialityTerm"]:
        fields["confidentialityTerm"] = "years"

    return NdaUpdates(**fields), rejected
