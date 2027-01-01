import sqlite3

import pytest

from app.db import connect, reset_database

INSERT = "INSERT INTO users (email, password_hash) VALUES (?, 'hash')"


def test_reset_creates_the_tables(tmp_path):
    database = tmp_path / "nested/test.db"
    reset_database(database)
    with connect(database) as connection:
        tables = connection.execute(
            "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name"
        ).fetchall()
    assert tables == [("drafts",), ("sessions",), ("users",)]


def test_reset_removes_existing_rows(tmp_path):
    database = tmp_path / "test.db"
    reset_database(database)
    with connect(database) as connection:
        connection.execute(INSERT, ("a@example.com",))
    reset_database(database)
    with connect(database) as connection:
        assert connection.execute("SELECT COUNT(*) FROM users").fetchone() == (0,)


def test_email_is_unique_ignoring_case(tmp_path):
    database = tmp_path / "test.db"
    reset_database(database)
    with pytest.raises(sqlite3.IntegrityError), connect(database) as connection:
        connection.execute(INSERT, ("a@example.com",))
        connection.execute(INSERT, ("A@Example.com",))
