# @autonomy/agent-websearch

OpenAI + Tavily 搜索增强 Agent，HTTP 接口 `POST /invoke`，可直接挂到平台的 x402 计费通道上。

## 快速开始
```bash
cd packages/agent-websearch
cp .env.example .env    # 填 OPENAI_API_KEY / TAVILY_API_KEY
yarn workspace @autonomy/agent-websearch dev
# 健康检查
curl http://localhost:8787/ping
# 本地自测
yarn workspace @autonomy/agent-websearch demo
```

详细接入、计费与 API 说明见 `doc/agent-websearch.md`。
