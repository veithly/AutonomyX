# @autonomy/agent-websearch

OpenAI + Tavily search-enhanced Agent with HTTP interface `POST /invoke`, can be directly integrated with the platform's x402 billing channel.

## Quick Start
```bash
cd packages/agent-websearch
cp .env.example .env    # Fill in OPENAI_API_KEY / TAVILY_API_KEY
yarn workspace @autonomy/agent-websearch dev
# Health check
curl http://localhost:8787/ping
# Local test
yarn workspace @autonomy/agent-websearch demo
```

For detailed integration, billing, and API documentation, see `doc/agent-websearch.md`.
