from dataclasses import replace

from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


def test_health(settings):
    with TestClient(create_app(settings)) as client:
        response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_startup_creates_the_database(settings):
    with TestClient(create_app(settings)):
        assert settings.database_path.is_file()


def test_serves_the_frontend(settings):
    with TestClient(create_app(settings)) as client:
        response = client.get("/")
    assert response.status_code == 200
    assert "Home page" in response.text


def test_unknown_paths_are_404(settings):
    with TestClient(create_app(settings)) as client:
        assert client.get("/missing").status_code == 404
        assert client.get("/api/missing").status_code == 404


def test_runs_without_a_frontend_build(settings, tmp_path):
    app = create_app(replace(settings, static_dir=tmp_path / "absent"))
    with TestClient(app) as client:
        assert client.get("/api/health").status_code == 200
        assert client.get("/").status_code == 404


def test_settings_come_from_the_environment(monkeypatch, tmp_path):
    monkeypatch.setenv("DATABASE_PATH", str(tmp_path / "db"))
    monkeypatch.setenv("STATIC_DIR", str(tmp_path / "static"))
    monkeypatch.setenv("OPENROUTER_API_KEY", "test-key")
    assert Settings.from_env() == Settings(tmp_path / "db", tmp_path / "static", "test-key")
