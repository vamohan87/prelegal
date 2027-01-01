"""Settings, read from the environment with defaults for local development."""

import os
from dataclasses import dataclass, field
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]


@dataclass(frozen=True)
class Settings:
    database_path: Path
    static_dir: Path
    # Left out of repr so that it cannot end up in a log.
    openrouter_api_key: str | None = field(default=None, repr=False)
    documents_dir: Path = REPO_ROOT / "documents"
    catalog_path: Path = REPO_ROOT / "catalog.json"

    @classmethod
    def from_env(cls) -> "Settings":
        return cls(
            database_path=Path(
                os.getenv("DATABASE_PATH", REPO_ROOT / "backend/data/prelegal.db")
            ),
            static_dir=Path(os.getenv("STATIC_DIR", REPO_ROOT / "frontend/out")),
            openrouter_api_key=os.getenv("OPENROUTER_API_KEY") or None,
        )
