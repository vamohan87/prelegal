# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

This is a SaaS product to allow users to draft legal agreements based on templates in the templates directory. The user can carry out AI chat in order to establish what document they want and how to fill in the fields. The available documents are covered in the catalog.json file in the project root, included here:

@catalog.json

The goal is to support all 11 document types via AI chat, with user authentication and document persistence. So far only the Mutual NDA is supported, filled in by AI chat.

## Development process

When instructed to build a feature:

1. Use your Atlassian tools to read the feature instructions from Jira
2. Develop the feature - do not skip any step from the feature-dev 7 step process
3. Thoroughly test the feature with unit tests and integration tests and fix any issues
4. Submit a PR using your github tools

The GitHub connector's token can open PRs but not merge them. When asked to merge, merge the branch locally with `--no-ff` and push `main`.

## AI design

When writing code to make calls to LLMs, use your Cerebras skill (`.claude/skills/cerebras/SKILL.md`) to use LiteLLM via OpenRouter to the `openrouter/openai/gpt-oss-120b` model with Cerebras as the inference provider. You should use Structured Outputs so that you can interpret the results and populate fields in the legal document.

There is an `OPENROUTER_API_KEY` in the `.env` file in the project root.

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

Prelegal is at an early stage. As of 1 January 2027:

| Ticket | Implemented |
|---|---|
| PL-2 | Common Paper templates in `templates/` and `catalog.json` |
| PL-3 | Mutual NDA creator: form, live preview and save as PDF through the browser's print window |
| PL-4 | V1 foundation: static frontend served by FastAPI in one Docker container, a health check (`/api/health`), a temporary SQLite `users` table and start/stop scripts |
| PL-5 | AI chat that fills in the Mutual NDA (`/api/chat`), replacing the form. Color scheme applied to the side panel only |

Not yet built: the other document types, sign up and sign in, and document saving. What the user types is sent to the backend and on to OpenRouter and Cerebras; nothing is saved.

Coming next: PL-6 (all supported document types, suggesting the closest one for an unsupported request), then PL-7 (sign up and sign in, saved documents, visual polish and a "draft, needs legal review" disclaimer).

## Commands

From the project root, `scripts/start-<mac|linux>.sh` (or `start-windows.ps1`) builds and starts the container on http://localhost:8000, and the matching `stop-` script removes it. There is no CI.

From `backend/` (uv, Python 3.13):

```bash
uv run pytest                   # unit and API tests
uv run pytest -m integration    # container tests; need Docker and port 8000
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

npx vitest run src/__tests__/nda.test.ts      # one test file
npx vitest run -t "formats a date"            # tests matching a name
```

## Next.js version

Read `frontend/AGENTS.md` before writing Next.js code: this version differs from what you may know, and its docs are in `frontend/node_modules/next/dist/docs/`.

## Architecture

- One container: the `Dockerfile` builds the frontend to static files (`output: "export"`, so no Next.js server features at request time), and FastAPI serves them alongside `/api`.
- `backend/app/main.py` is an app factory. Add API routes as modules in `app/api/`. The static files are mounted at `/` after the routers.
- `backend/app/db.py` deletes and recreates the SQLite database from `app/schema.sql` on every start. Settings are in `app/config.py`.
- `compose.yaml` publishes the port on localhost only, because there is no authentication and each chat request costs money. Of `.env`, it passes only `OPENROUTER_API_KEY` into the container.
- `backend/app/llm.py` is the only code that calls LiteLLM. `app/nda.py` holds the Mutual NDA's Structured Outputs models, prompt and value checks; its field names mirror `NdaValues`. `app/api/chat.py` is stateless: the client sends the history, current values and its local date.
- Unit tests replace the model call. The container tests run without a key, so no test calls the model.
- `frontend/src/app/page.tsx` is a server component that reads `../templates/Mutual-NDA.md` at build time, converts it to HTML with `marked`, and passes it to the client component `NdaCreator`. The build therefore needs the whole repo, not just `frontend/`. The HTML is injected with `dangerouslySetInnerHTML`, which is safe only because it comes from a file in this repo. Never route user input through it.
- `NdaCreator` owns the state. It stores only the user's edits and merges them over `defaultValues` on each render. The effective date defaults to today via `useSyncExternalStore`, so the prerendered page has no date and there is no hydration mismatch.
- `ChatPanel` is document-agnostic; `NdaCreator` gives it a `send` function, which calls `/api/chat` (`src/lib/chat.ts`) and merges the returned changes into the edits with `applyUpdates`. `NdaDocument` is the preview, which is also what gets printed. Pure logic (merging, formatting, the blank-field list, the PDF file name) is in `src/lib/nda.ts`.
- `npm run dev` proxies `/api` to port 8000. `next.config.ts` keeps this apart from the static export, which does not allow rewrites.
- The PDF is `window.print()`, so its layout is controlled by the CSS in `app/globals.css`. `document.title` is changed temporarily to set the suggested file name.

## Templates

- `templates/` holds Common Paper agreements under CC BY 4.0 (the rest of the repo is MIT). Keep the attribution, including in generated documents. `catalog.json` at the root lists each template with a name and description.
- The cover page wording is duplicated in `frontend/src/components/NdaDocument.tsx` and `templates/Mutual-NDA-coverpage.md`. Change both together.
- The Standard Terms version cited on the cover page must match the one in `templates/Mutual-NDA.md` (currently 1.1).

## Debug log

`debug.md` records issues found while building, plus known gaps in testing. When you fix a bug, add a row as described at the end of that file.
