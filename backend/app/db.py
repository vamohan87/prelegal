"""SQLite access. The database is temporary: it is recreated on every start."""

import sqlite3
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path

from fastapi import Request

SCHEMA_PATH = Path(__file__).with_name("schema.sql")


@contextmanager
def connect(database_path: Path) -> Iterator[sqlite3.Connection]:
    """Open a connection, commit on success, and always close it."""
    connection = sqlite3.connect(database_path)
    try:
        connection.execute("PRAGMA foreign_keys = ON")
        with connection:
            yield connection
    finally:
        connection.close()


def database_path(request: Request) -> Path:
    """The app's database. Use as a dependency."""
    return request.app.state.settings.database_path


def reset_database(database_path: Path) -> None:
    """Delete any existing database and create an empty one from the schema.

    The delete matters: a restarted container keeps its filesystem.
    """
    database_path.parent.mkdir(parents=True, exist_ok=True)
    database_path.unlink(missing_ok=True)
    with connect(database_path) as connection:
        connection.executescript(SCHEMA_PATH.read_text(encoding="utf-8"))
