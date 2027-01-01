"""The documents that can be drafted, one JSON definition each in documents/.

The frontend reads the same files to draw the cover page, so a field's key,
label and type are defined once.
"""

import json
from pathlib import Path
from typing import Literal

from pydantic import BaseModel

PARTY_FIELDS = {
    "company": ("company", "Which company is the {role}?"),
    "name": ("signer name", "Who will sign for the {role}?"),
    "title": ("signer title", "What is the job title of the {role}'s signer?"),
    "address": ("notice address", "What email or postal address should notices to the {role} go to?"),
}


class Option(BaseModel):
    value: str
    text: str


class Field(BaseModel):
    key: str
    label: str
    type: Literal["text", "date", "years", "choice"]
    help: str
    question: str
    options: list[Option] = []
    # Setting this field also picks an option of a choice field.
    selects: dict[str, str] = {}
    default: str | None = None
    # Not asked about unless the user raises it.
    optional: bool = False


class Definition(BaseModel):
    id: str
    title: str
    template: str
    roles: tuple[str, str]
    fields: list[Field]
    # Filled in from catalog.json.
    description: str = ""

    def labels(self) -> dict[str, str]:
        """Every key the document has, with its label."""
        labels = {field.key: field.label for field in self.fields}
        for number, role in enumerate(self.roles, start=1):
            for part, (name, _) in PARTY_FIELDS.items():
                labels[f"party{number}.{part}"] = f"{role} {name}"
        return labels

    def questions(self) -> list[tuple[str, str]]:
        """The blanks in the order to ask about them: companies, terms, signers."""
        parties = {
            part: [
                (f"party{number}.{part}", question.format(role=role))
                for number, role in enumerate(self.roles, start=1)
            ]
            for part, (_, question) in PARTY_FIELDS.items()
        }
        return [
            *parties["company"],
            *((field.key, field.question) for field in self.fields if not field.optional),
            *parties["name"],
            *parties["title"],
            *parties["address"],
        ]


def load_documents(directory: Path, catalog_path: Path) -> dict[str, Definition]:
    """Read every definition, keyed by id. Raises if one is invalid."""
    catalog = {
        entry["filename"]: entry["description"]
        for entry in json.loads(catalog_path.read_text(encoding="utf-8"))
    }
    documents = {}
    for path in sorted(directory.glob("*.json")):
        document = Definition.model_validate_json(path.read_text(encoding="utf-8"))
        document.description = catalog[document.template]
        documents[document.id] = document
    if not documents:
        raise RuntimeError(f"No document definitions in {directory}")
    return documents
