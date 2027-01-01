"""End to end: build and start the container with the real scripts.

Run with `uv run pytest -m integration`. It needs Docker and port 8000, and it
stops a Prelegal container that is already running.
"""

import json
import os
import re
import subprocess
import sys
import urllib.error
import urllib.request

import pytest

from app.config import REPO_ROOT

pytestmark = pytest.mark.integration

URL = "http://localhost:8000"


def run_script(action: str) -> None:
    if sys.platform == "win32":
        script = REPO_ROOT / f"scripts/{action}-windows.ps1"
        command = ["powershell", "-ExecutionPolicy", "Bypass", "-File", str(script)]
    else:
        system = "mac" if sys.platform == "darwin" else "linux"
        command = [str(REPO_ROOT / f"scripts/{action}-{system}.sh")]
    subprocess.run(command, check=True)


def compose(*args: str) -> str:
    command = ["docker", "compose", "-f", str(REPO_ROOT / "compose.yaml"), *args]
    return subprocess.run(command, check=True, capture_output=True, text=True).stdout


def get(path: str) -> str:
    with urllib.request.urlopen(URL + path, timeout=10) as response:
        return response.read().decode()


def in_container(code: str) -> str:
    return compose("exec", "-T", "app", "python", "-c", code).strip()


@pytest.fixture(scope="module", autouse=True)
def container():
    # Started without a key, so that the tests never call the model. A variable
    # set in the shell, even to nothing, overrides the root .env file.
    with pytest.MonkeyPatch.context() as monkeypatch:
        monkeypatch.setitem(os.environ, "OPENROUTER_API_KEY", "")
        run_script("start")
        yield
        run_script("stop")


def test_health():
    assert get("/api/health") == '{"status":"ok"}'


def test_serves_the_built_frontend():
    page = get("/")
    # The page is built before it is known who is signed in.
    assert "Loading Prelegal" in page
    assert "Mutual Non-Disclosure Agreement" in page
    assert "Software License Agreement" in page
    assets = re.findall(r'(?:src|href)="(/_next/[^"]+)"', page)
    assert assets
    for asset in assets:
        assert get(asset)
    assert "<svg" in get("/icon.svg")


def test_chat_needs_an_account_and_a_key():
    body = {
        "messages": [{"role": "user", "content": "Hello"}],
        "values": {},
        "today": "2027-01-01",
    }
    request = urllib.request.Request(
        URL + "/api/chat",
        data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json"},
    )
    with pytest.raises(urllib.error.HTTPError) as error:
        urllib.request.urlopen(request, timeout=10)
    assert error.value.code == 401

    signup = urllib.request.Request(
        URL + "/api/auth/signup",
        data=json.dumps({"email": "c@example.com", "password": "password1"}).encode(),
        headers={"Content-Type": "application/json"},
    )
    with urllib.request.urlopen(signup, timeout=10) as response:
        cookie = response.headers["Set-Cookie"].split(";")[0]

    request.add_header("Cookie", cookie)
    with pytest.raises(urllib.error.HTTPError) as error:
        urllib.request.urlopen(request, timeout=10)
    assert error.value.code == 503


def test_unknown_page_is_404():
    with pytest.raises(urllib.error.HTTPError) as error:
        get("/missing")
    assert error.value.code == 404


def test_restart_recreates_the_database():
    database = "import os, sqlite3; c = sqlite3.connect(os.environ['DATABASE_PATH']); "
    in_container(
        database
        + "c.execute(\"INSERT INTO users (email, password_hash) VALUES ('a@b.c', 'x')\"); c.commit()"
    )
    count = database + "print(c.execute('SELECT COUNT(*) FROM users').fetchone()[0])"
    assert int(in_container(count)) >= 1
    compose("restart")
    compose("up", "-d", "--wait")
    assert in_container(count) == "0"
