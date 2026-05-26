FROM python:3.12-slim

COPY --from=ghcr.io/astral-sh/uv:latest /uv /usr/local/bin/uv

WORKDIR /app

COPY pyproject.toml uv.lock .python-version ./
RUN uv sync --no-dev --frozen

COPY . .
RUN uv run python -m livekit.agents download-files

CMD ["uv", "run", "agent.py", "start"]
