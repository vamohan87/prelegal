# Prelegal

Prelegal is at an early stage. It currently drafts 11 kinds of Common Paper agreement by chatting with an AI: a Next.js frontend in [frontend/](frontend/), served by a FastAPI backend in [backend/](backend/), in one Docker container. Users sign up, and their documents are saved as they chat, so they can be reopened later. Every document is a draft that needs legal review.

**Status:** In progress. Expected to be completed in 2 days, by 2 January 2027.

## Getting started

Clone the repository:

```bash
git clone https://github.com/vamohan87/prelegal.git
cd prelegal
```

The chat needs an [OpenRouter](https://openrouter.ai/) API key, in a `.env` file in the project root:

```
OPENROUTER_API_KEY=your-key
```

What you type in the chat is sent to OpenRouter and its model provider, Cerebras.

With [Docker](https://docs.docker.com/get-docker/) running, start the app and open http://localhost:8000:

```bash
scripts/start-mac.sh      # or scripts/start-linux.sh
scripts/stop-mac.sh       # or scripts/stop-linux.sh
```

On Windows, in PowerShell:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/start-windows.ps1
powershell -ExecutionPolicy Bypass -File scripts/stop-windows.ps1
```

The database is temporary: it is recreated every time the container starts, which removes all accounts and saved documents.

To work on the code, see [frontend/README.md](frontend/README.md) and [backend/README.md](backend/README.md).

## License

Released under the [MIT License](LICENSE).

The exception is [templates/](templates/), which holds Common Paper agreement templates licensed under [CC BY 4.0](templates/LICENSE.txt). They are listed in [catalog.json](catalog.json).
