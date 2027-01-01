# Prelegal backend

A FastAPI app that serves the API under `/api` and the built frontend at `/`.
Needs [uv](https://docs.astral.sh/uv/).

```bash
uv run --env-file ../.env uvicorn app.main:create_app --factory --reload   # http://localhost:8000
uv run pytest                   # unit and API tests
uv run pytest -m integration    # builds and runs the container
```

To see the frontend when running outside Docker, first run `npm run build` in
`../frontend`.

`POST /api/chat` drafts a document. It sends the conversation to
`openai/gpt-oss-120b` through OpenRouter, with Cerebras as the provider, and
returns a reply, the document chosen and the values to change. It needs
`OPENROUTER_API_KEY`, and answers 503 without it. The documents are defined in
`../documents`; the model's instructions and the checks on its answers are in
`app/drafting.py`.

The chat needs a signed-in user (401 otherwise) and saves each answered turn,
returning the saved document's `draftId`. Accounts are under `/api/auth`
(`signup`, `signin`, `signout`, `me`), with the session in an HttpOnly cookie.
`/api/drafts` lists the user's saved documents, and `/api/drafts/{id}` reads or
deletes one. `/api/health` needs no account.

The SQLite database is deleted and recreated from `app/schema.sql` on every start.
`DATABASE_PATH` and `STATIC_DIR` override the default locations.

The integration tests need Docker and port 8000, and stop a running Prelegal
container.
