# Aperture Voice Interviewer Agent

LiveKit agent for AI voice interviews. Uses ElevenLabs STT/TTS, OpenAI LLM by default, and manual turn control (candidate presses Done answering).

## First-time setup

From this directory:

```bash
uv sync
```

Load env from repo root (`.env.local` is read automatically when you run `agent.py`):

- `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`
- `CONVEX_URL`, `AGENT_SHARED_SECRET`
- `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID` (optional, defaults to Rachel)
- `APERTURE_LLM_PROVIDER=openai`
- `OPENAI_API_KEY`, `OPENAI_MODEL=gpt-5-mini`
- `OPENROUTER_API_KEY`, `OPENROUTER_MODEL=openai/gpt-5-mini` (optional fallback/override)
- `GEMINI_API_KEY` or `GOOGLE_API_KEY` (optional final fallback/override)

## Run locally

Development (recommended while building):

```bash
uv run agent.py dev
```

Production worker:

```bash
uv run agent.py start
```

Run the LiveKit worker (handles screening interviews and final-round project defense):

```bash
uv run agent.py dev
```

Final-round rooms (`final-round-*`) are routed inside the same worker. You only need a separate process if you deploy the legacy standalone worker:

```bash
uv run final_round_agent.py dev
```

The final-round worker registers `aperture-final-round-v1`. It uses the same
OpenAI Responses LLM and ElevenLabs STT/TTS credentials. Sales roleplays also
load Silero VAD and the multilingual turn detector for natural interruptions.

If you see `address already in use` on port 8081, another agent process is still running:

```bash
lsof -nP -iTCP:8081 -sTCP:LISTEN
kill <pid>
```

## Tests

```bash
uv run pytest -q
```
