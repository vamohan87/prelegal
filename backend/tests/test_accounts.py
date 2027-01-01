"""Accounts, and the documents saved for them."""

from dataclasses import replace

import pytest
from fastapi.testclient import TestClient

from app.db import connect
from app.main import create_app
from tests.conftest import sign_up
from tests.test_chat import REQUEST, answer, model_answers

CREDENTIALS = {"email": "a@example.com", "password": "password1"}


@pytest.fixture
def app(settings):
    return create_app(replace(settings, openrouter_api_key="test-key"))


@pytest.fixture
def client(app):
    with TestClient(app) as client:
        yield client


def turn(client, text="Delaware law", **body):
    messages = [
        {"role": "assistant", "content": "Hello!"},
        {"role": "user", "content": text},
    ]
    return client.post("/api/chat", json={**REQUEST, "messages": messages, **body})


def test_sign_up_sign_out_and_sign_in(client):
    response = sign_up(client)
    cookie = response.headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=lax" in cookie
    assert client.get("/api/auth/me").json() == {"email": "a@example.com"}

    token = client.cookies["session"]
    assert client.post("/api/auth/signout").status_code == 204
    assert client.get("/api/auth/me").status_code == 401
    # The token is dead, not merely forgotten by the browser.
    client.cookies.set("session", token)
    assert client.get("/api/auth/me").status_code == 401

    client.cookies.clear()
    upper = {**CREDENTIALS, "email": " A@Example.com "}
    assert client.post("/api/auth/signin", json=upper).json() == {"email": "a@example.com"}
    assert client.get("/api/auth/me").status_code == 200


def test_passwords_and_tokens_are_not_stored(client, settings):
    sign_up(client)
    with connect(settings.database_path) as connection:
        (password_hash,) = connection.execute("SELECT password_hash FROM users").fetchone()
        (token_hash,) = connection.execute("SELECT token_hash FROM sessions").fetchone()
    assert "password1" not in password_hash
    assert token_hash != client.cookies["session"]


@pytest.mark.parametrize(
    ("body", "status"),
    [
        ({**CREDENTIALS, "email": "not-an-email"}, 422),
        ({**CREDENTIALS, "email": "a b@example.com"}, 422),
        ({**CREDENTIALS, "password": "short"}, 422),
        ({**CREDENTIALS, "password": "x" * 129}, 422),
        ({**CREDENTIALS, "email": "A@EXAMPLE.COM"}, 409),
    ],
)
def test_sign_up_is_refused(client, body, status):
    sign_up(client)
    assert client.post("/api/auth/signup", json=body).status_code == status


def test_wrong_password_and_unknown_email_look_alike(client):
    sign_up(client)
    client.cookies.clear()
    wrong = client.post("/api/auth/signin", json={**CREDENTIALS, "password": "password2"})
    unknown = client.post("/api/auth/signin", json={**CREDENTIALS, "email": "b@example.com"})
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json() == unknown.json()
    assert "session" not in client.cookies


def test_signed_out_requests_are_refused_before_the_model_is_called(client, monkeypatch):
    calls = model_answers(monkeypatch)
    assert turn(client).status_code == 401
    assert client.get("/api/drafts").status_code == 401
    assert client.get("/api/drafts/x").status_code == 401
    assert client.delete("/api/drafts/x").status_code == 401
    assert calls == []


def test_chat_saves_each_turn_to_one_draft(client, monkeypatch):
    model_answers(
        monkeypatch,
        answer(updates={"governingLaw": "Delaware"}),
        answer(reply="Done.", updates={"product": "Widget"}),
    )
    sign_up(client)
    first = turn(client, values={"party1.company": "Acme"}).json()
    draft_id = first["draftId"]

    # The browser may have dropped old messages; the saved history must not.
    second = turn(
        client,
        "It is Widget",
        values={"party1.company": "Acme", "governingLaw": "Delaware"},
        draftId=draft_id,
        shownDate="2026-12-31",
    )
    assert second.json()["draftId"] == draft_id

    (summary,) = client.get("/api/drafts").json()
    assert summary["id"] == draft_id
    assert summary["document"] == "pilot"

    draft = client.get(f"/api/drafts/{draft_id}").json()
    assert draft["values"] == {
        "party1.company": "Acme",
        "governingLaw": "Delaware",
        "product": "Widget",
    }
    assert draft["shownDate"] == "2026-12-31"
    assert [message["content"] for message in draft["messages"]] == [
        "Hello!",
        "Delaware law",
        first["reply"],
        "It is Widget",
        "Done.\n\nWhat next?",
    ]


def test_drafts_are_listed_latest_first_and_can_be_deleted(client, monkeypatch):
    model_answers(monkeypatch, answer(), answer(), answer())
    sign_up(client)
    older = turn(client).json()["draftId"]
    newer = turn(client).json()["draftId"]
    assert [item["id"] for item in client.get("/api/drafts").json()] == [newer, older]

    assert client.delete(f"/api/drafts/{older}").status_code == 204
    assert client.get(f"/api/drafts/{older}").status_code == 404
    assert client.delete(f"/api/drafts/{older}").status_code == 404
    assert [item["id"] for item in client.get("/api/drafts").json()] == [newer]


def test_a_failed_turn_saves_nothing(client, monkeypatch):
    model_answers(monkeypatch, error=RuntimeError("down"))
    sign_up(client)
    assert turn(client).status_code == 502
    assert client.get("/api/drafts").json() == []


def test_a_draft_deleted_during_a_turn_stays_deleted(client, monkeypatch):
    model_answers(monkeypatch, answer(), answer())
    sign_up(client)
    draft_id = turn(client).json()["draftId"]
    from app import saved

    # Deleted after the ownership check, while the model is answering.
    monkeypatch.setattr(saved, "exists", lambda *args: True)
    client.delete(f"/api/drafts/{draft_id}")
    assert turn(client, draftId=draft_id).status_code == 200
    assert client.get("/api/drafts").json() == []


def test_users_cannot_reach_each_others_drafts(app, client, monkeypatch):
    calls = model_answers(monkeypatch, answer())
    sign_up(client)
    draft_id = turn(client).json()["draftId"]

    other = TestClient(app)
    sign_up(other, "b@example.com")
    assert other.get("/api/drafts").json() == []
    assert other.get(f"/api/drafts/{draft_id}").status_code == 404
    assert other.delete(f"/api/drafts/{draft_id}").status_code == 404
    assert turn(other, draftId=draft_id).status_code == 404
    assert len(calls) == 1
    assert client.get(f"/api/drafts/{draft_id}").status_code == 200


def test_a_reopened_draft_tells_the_model_the_date_on_show(client, monkeypatch):
    calls = model_answers(monkeypatch, answer())
    sign_up(client)
    turn(client, document="mutual-nda", shownDate="2026-03-05", today="2027-01-01")

    prompt = calls[0]["messages"][0]["content"]
    assert "Unconfirmed default: '2026-03-05'" in prompt
    assert "Today's date is 2027-01-01" in prompt
