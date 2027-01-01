"""Settings, read from the environment with defaults for local development."""

import os
from dataclasses import dataclass
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]


@dataclass(frozen=True)
class Settings:
    database_path: Path
    static_dir: Path

    @classmethod
    def from_env(cls) -> "Settings":
        return cls(
            database_path=Path(
                os.getenv("DATABASE_PATH", REPO_ROOT / "backend/data/prelegal.db")
            ),
            static_dir=Path(os.getenv("STATIC_DIR", REPO_ROOT / "frontend/out")),
        )
