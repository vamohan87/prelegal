# Build the frontend to static files.
FROM node:24-slim AS frontend
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
# The build reads these.
COPY templates/ ../templates/
COPY documents/ ../documents/
RUN npm run build

# Run the backend, which also serves those files.
FROM python:3.13-slim
COPY --from=ghcr.io/astral-sh/uv:0.11.6 /uv /usr/local/bin/uv
ENV UV_COMPILE_BYTECODE=1 UV_PYTHON_DOWNLOADS=never
WORKDIR /app/backend
COPY backend/pyproject.toml backend/uv.lock ./
RUN uv sync --frozen --no-dev
COPY backend/app ./app
COPY catalog.json /app/
COPY documents/ /app/documents/
COPY --from=frontend /app/frontend/out /app/frontend/out

ENV PATH="/app/backend/.venv/bin:$PATH" \
    DATABASE_PATH=/tmp/prelegal/prelegal.db \
    STATIC_DIR=/app/frontend/out
USER nobody
EXPOSE 8000
HEALTHCHECK --interval=5s --timeout=3s --start-period=10s --retries=5 \
    CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://localhost:8000/api/health', timeout=2)"]
CMD ["uvicorn", "app.main:create_app", "--factory", "--host", "0.0.0.0", "--port", "8000"]
