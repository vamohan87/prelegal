# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

This is a SaaS product to allow users to draft legal agreements based on templates in the templates directory. The user can carry out AI chat in order to establish what document they want and how to fill in the fields. The available documents are covered in the catalog.json file in the project root, included here:

@catalog.json

The goal is to support all 11 document types via AI chat, with user authentication and document persistence. All of this is built: signed-in users draft any of the 11 in the chat, and their drafts are saved until the server restarts.

## Development process

When instructed to build a feature:

1. Use your Atlassian tools to read the feature instructions from Jira
2. Develop the feature - do not skip any step from the feature-dev 7 step process
3. Thoroughly test the feature with unit tests and integration tests and fix any issues
4. Submit a PR using your github tools

The GitHub connector's token can open PRs but not merge them. When asked to merge, merge the branch locally with `--no-ff` and push `main`.

## AI design

When writing code to make calls to LLMs, use your Cerebras skill (`.claude/skills/cerebras/SKILL.md`) to use LiteLLM via OpenRouter to the `openrouter/openai/gpt-oss-120b` model with Cerebras as the inference provider. You should use Structured Outputs so that you can interpret the results and populate fields in the legal document.

There is an `OPENROUTER_API_KEY` in the `.env` file in the project root. As of 1 January 2027 it is a free-tier key with a $1 limit, so keep `max_tokens` set in `app/llm.py`: without it OpenRouter refuses requests with 402.

Mocked tests do not show how the model behaves. After changing a prompt or schema, also try a few real conversations against a running server.

## Technical design

- The entire project should be packaged into a Docker container.
- The backend should be in `backend/` and be a uv project, using FastAPI.
- The frontend should be in `frontend/`.
- The database should use SQLite and be created from scratch each time the Docker container is brought up, allowing for a users table with sign up and sign in.
- Consider statically building the frontend and serving it via FastAPI, if that will work.
- Backend available at http://localhost:8000

There should be scripts in `scripts/` for:

```bash
# Mac
scripts/start-mac.sh    # Start
scripts/stop-mac.sh     # Stop

# Linux
scripts/start-linux.sh
scripts/stop-linux.sh

# Windows
scripts/start-windows.ps1
scripts/stop-windows.ps1
```

## Color scheme

- Accent Yellow: `#ecad0a`
- Blue Primary: `#209dd7`
- Purple Secondary: `#753991` (submit buttons)
- Dark Navy: `#032147` (headings)
- Gray Text: `#888888`

## State of the code

Prelegal is at an early stage. As of 1 January 2027, PL-2 to PL-7 are merged into `main` and no other ticket is open in the PL project:

| Ticket | Implemented |
|---|---|
| PL-2 | Common Paper templates in `templates/` and `catalog.json` |
| PL-3 | Mutual NDA creator: form, live preview and save as PDF through the browser's print window |
| PL-4 | V1 foundation: static frontend served by FastAPI in one Docker container, a health check (`/api/health`), a temporary SQLite `users` table and start/stop scripts |
| PL-5 | AI chat that fills in the Mutual NDA (`/api/chat`), replacing the form. Color scheme applied to the side panel only |
| PL-6 | All 11 document types in the chat, each with a generated cover page. Offers the closest type for an unsupported request; the server adds a follow-up question whenever blanks remain |
| PL-7 | Sign up and sign in, drafts saved after every reply (list, reopen, delete), restyle in the color scheme, and a "draft, needs legal review" disclaimer on screen and in the PDF |

What the user types is sent to the backend and on to OpenRouter and Cerebras, and the conversation is saved in the temporary database.

Not built: a database that survives restarts, HTTPS, rate limits, password reset, email verification, editing a field by hand, CI and legal review of the field questions and generated cover pages.

## Commands

From the project root, `scripts/start-<mac|linux>.sh` (or `start-windows.ps1`) builds and starts the container on http://localhost:8000, and the matching `stop-` script removes it. There is no CI.

From `backend/` (uv, Python 3.13):

```bash
uv run pytest                   # unit and API tests
uv run pytest -m integration    # container tests; need Docker and port 8000, and remove a running Prelegal container
uv run --env-file ../.env uvicorn app.main:create_app --factory --reload
```

From `frontend/` (Node.js 24.15 or later; there is no root `package.json`):

```bash
npm install
npm run dev        # http://localhost:3000; chat needs the backend on :8000
npm run build      # static export to out/
npm run lint
npm test           # Vitest, single run
npx tsc --noEmit   # type check

npx vitest run src/__tests__/documents.test.ts   # one test file
npx vitest run -t "formats a date"            # tests matching a name
```

## Next.js version

Read `frontend/AGENTS.md` before writing Next.js code: this version differs from what you may know, and its docs are in `frontend/node_modules/next/dist/docs/`.

## Architecture

- One container: the `Dockerfile` builds the frontend to static files (`output: "export"`, so no Next.js server features at request time), and FastAPI serves them alongside `/api`.
- `backend/app/main.py` is an app factory. Add API routes as modules in `app/api/`. The static files are mounted at `/` after the routers.
- `backend/app/db.py` deletes and recreates the SQLite database from `app/schema.sql` on every start. Settings are in `app/config.py`.
- `compose.yaml` publishes the port on localhost only, because anyone can sign up, it is plain HTTP and each chat request costs money. Of `.env`, it passes only `OPENROUTER_API_KEY` into the container.
- `documents/<id>.json` defines each document: its roles, blanks (key, label, type, question) and, for the Mutual NDA, the cover page wording. The backend reads these at runtime and the frontend at build time, so a new document needs no new code. `terms` lists the highlighted words in the template that a field answers; a test fails if one is not covered. Values carry over between documents by key, so a key must mean the same everywhere.
- `backend/app/llm.py` is the only code that calls LiteLLM. `app/drafting.py` builds the Structured Outputs schema and prompt for a document, checks the values and adds any missing follow-up question. For `app/api/chat.py` the client sends the history, the document id, values, skipped blanks, its local date and the draft id; the handler then saves the turn. Choosing or changing document costs a second model call, made with the new document's fields.
- `app/auth.py` hashes passwords with scrypt and keeps sessions in the database (an HttpOnly cookie). Routes needing a user depend on `current_user`, and routes needing the database on `db.database_path`. Everything under `/api` needs a user except `/api/health`, which the Docker health check calls, and sign up, sign in and sign out.
- `app/saved.py` holds the queries for saved drafts; all filter by user. A later turn appends the latest message and the reply, because the client sends only the last 40 messages. `shown_date` keeps the date a reopened draft shows for "today" without storing it as a value.
- The model is unreliable about some instructions, so the server enforces them: a follow-up question while blanks remain, and skips only when the user's latest message has words such as "skip" or "leave blank".
- Unit tests replace the model call. The container tests run without a key, so no test calls the model.
- `frontend/src/app/page.tsx` is a server component that reads `../documents` and `../templates` at build time (`src/lib/templates.ts`) and passes them to the client component `App`, which handles sign in and switches between `DocumentCreator` and `SavedDrafts`. There is one route, so the prerendered page shows only a loading line until `/api/auth/me` answers. The build therefore needs the whole repo, not just `frontend/`. The terms HTML is injected with `dangerouslySetInnerHTML`, which is safe only because it comes from files in this repo. Never route user input through it.
- `App` keeps the editor mounted while the saved list is shown, so a conversation is not lost. A replaced editor can still receive a reply, which `App` ignores by comparing workspace keys.
- `src/lib/api.ts` makes every backend call. A 401 throws an `ApiError` that sends the user back to sign in.
- `src/lib/terms.ts` turns the templates' `a.` and `i.` sub-items into lists before rendering, without changing the files.
- `DocumentCreator` (remounted for each new or reopened draft) owns the draft: one flat map of values (`party1.company`, `governingLaw`, ...) holding only what the user has given. Defaults are applied on display. Today's date comes from `useSyncExternalStore`, so the prerendered page has no date and there is no hydration mismatch.
- `ChatPanel` is document-agnostic and stays mounted when the document changes, which keeps the history. `DocumentPreview` is what gets printed. Pure logic is in `src/lib/documents.ts`.
- `npm run dev` proxies `/api` to port 8000. `next.config.ts` keeps this apart from the static export, which does not allow rewrites.
- The PDF is `window.print()`, so its layout is controlled by the CSS in `app/globals.css`. Print CSS hides the app's controls by class, so hide any new one there too. `document.title` is changed temporarily to set the suggested file name.

## Templates

- `templates/` holds Common Paper agreements under CC BY 4.0 (the rest of the repo is MIT). Keep the attribution, including in generated documents. `catalog.json` at the root lists each template with a name and description.
- The NDA's cover page wording is duplicated in `documents/mutual-nda.json` and `templates/Mutual-NDA-coverpage.md`. Change both together.
- The other templates have no cover page, so `DocumentPreview` generates one and adds the attribution, which most of their files lack.
- A definition's `version` must match the one its template states. DPA, PSA and Design Partner state none.

## Debug log

`debug.md` records issues found while building, plus known gaps in testing. When you fix a bug, add a row as described at the end of that file.
