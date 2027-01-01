"""Passwords and sign-in sessions, using only the standard library."""

import hashlib
import hmac
import secrets
import sqlite3
from dataclasses import dataclass
from pathlib import Path

from fastapi import Depends, HTTPException, Request

from app.db import connect, database_path

SESSION_COOKIE = "session"


@dataclass(frozen=True)
class User:
    id: int
    email: str


def _scrypt(password: str, salt: bytes) -> bytes:
    return hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1)


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    return f"{salt.hex()}${_scrypt(password, salt).hex()}"


def verify_password(password: str, password_hash: str) -> bool:
    salt, expected = password_hash.split("$")
    return hmac.compare_digest(_scrypt(password, bytes.fromhex(salt)).hex(), expected)


def _token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def create_session(connection: sqlite3.Connection, user_id: int) -> str:
    """Start a session and return the token that goes in the cookie."""
    token = secrets.token_urlsafe(32)
    connection.execute(
        "INSERT INTO sessions (token_hash, user_id) VALUES (?, ?)",
        (_token_hash(token), user_id),
    )
    return token


def end_session(connection: sqlite3.Connection, token: str) -> None:
    connection.execute("DELETE FROM sessions WHERE token_hash = ?", (_token_hash(token),))


def current_user(request: Request, database: Path = Depends(database_path)) -> User:
    """The signed-in user. Use as a dependency on routes that need one."""
    token = request.cookies.get(SESSION_COOKIE)
    if token:
        with connect(database) as connection:
            row = connection.execute(
                "SELECT users.id, users.email FROM sessions"
                " JOIN users ON users.id = sessions.user_id WHERE token_hash = ?",
                (_token_hash(token),),
            ).fetchone()
        if row:
            return User(*row)
    raise HTTPException(401, "Please sign in.")
