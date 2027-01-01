"""Sign up, sign in and sign out."""

import sqlite3
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field

from app.auth import (
    SESSION_COOKIE,
    User,
    create_session,
    current_user,
    end_session,
    hash_password,
    verify_password,
)
from app.db import connect, database_path

router = APIRouter(prefix="/auth")

# Checked against when the email is unknown, so that both failures take as long.
UNKNOWN_USER_HASH = hash_password("no such user")


class Credentials(BaseModel):
    email: str = Field(max_length=254)
    password: str = Field(max_length=128)


class Account(BaseModel):
    email: str


def set_cookie(response: Response, token: str) -> None:
    # Not "secure": the app is served over plain HTTP on localhost.
    response.set_cookie(SESSION_COOKIE, token, httponly=True, samesite="lax")


@router.post("/signup", status_code=201)
def sign_up(
    body: Credentials, response: Response, database: Path = Depends(database_path)
) -> Account:
    email = body.email.strip()
    name, _, domain = email.partition("@")
    if not name or "." not in domain or " " in email:
        raise HTTPException(422, "Enter a valid email address.")
    if len(body.password) < 8:
        raise HTTPException(422, "Use a password of at least 8 characters.")

    password_hash = hash_password(body.password)
    try:
        with connect(database) as connection:
            user_id = connection.execute(
                "INSERT INTO users (email, password_hash) VALUES (?, ?)",
                (email, password_hash),
            ).lastrowid
            set_cookie(response, create_session(connection, user_id))
    except sqlite3.IntegrityError:
        raise HTTPException(409, "That email already has an account. Sign in instead.") from None
    return Account(email=email)


@router.post("/signin")
def sign_in(
    body: Credentials, response: Response, database: Path = Depends(database_path)
) -> Account:
    with connect(database) as connection:
        row = connection.execute(
            "SELECT id, email, password_hash FROM users WHERE email = ?",
            (body.email.strip(),),
        ).fetchone()
        correct = verify_password(body.password, row[2] if row else UNKNOWN_USER_HASH)
        if not row or not correct:
            raise HTTPException(401, "Wrong email or password.")
        set_cookie(response, create_session(connection, row[0]))
    return Account(email=row[1])


@router.post("/signout", status_code=204)
def sign_out(
    request: Request, response: Response, database: Path = Depends(database_path)
) -> None:
    token = request.cookies.get(SESSION_COOKIE)
    if token:
        with connect(database) as connection:
            end_session(connection, token)
    response.delete_cookie(SESSION_COOKIE)


@router.get("/me")
def me(user: User = Depends(current_user)) -> Account:
    return Account(email=user.email)
