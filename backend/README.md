# Prelegal backend

A FastAPI app that serves the API under `/api` and the built frontend at `/`.
Needs [uv](https://docs.astral.sh/uv/).

```bash
uv run uvicorn app.main:create_app --factory --reload   # http://localhost:8000
uv run pytest                   # unit and API tests
uv run pytest -m integration    # builds and runs the container
```

To see the frontend when running outside Docker, first run `npm run build` in
`../frontend`.

The SQLite database is deleted and recreated from `app/schema.sql` on every start.
`DATABASE_PATH` and `STATIC_DIR` override the default locations.

The integration tests need Docker and port 8000, and stop a running Prelegal
container.
