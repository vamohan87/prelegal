import pytest

from app.config import Settings


@pytest.fixture
def settings(tmp_path):
    """Settings pointing at a temporary database and a stand-in frontend build."""
    static_dir = tmp_path / "out"
    static_dir.mkdir()
    (static_dir / "index.html").write_text("<h1>Home page</h1>")
    (static_dir / "404.html").write_text("<h1>Not here</h1>")
    return Settings(database_path=tmp_path / "data/test.db", static_dir=static_dir)


def sign_up(client, email="a@example.com", password="password1"):
    """Create an account, leaving the client signed in to it."""
    response = client.post("/api/auth/signup", json={"email": email, "password": password})
    assert response.status_code == 201
    return response
