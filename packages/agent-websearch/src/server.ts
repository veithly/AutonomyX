import { config as loadEnv } from "dotenv";
import express from "express";
import pino from "pino";
import { tavily } from "@tavily/core";
import { OpenAI } from "openai";
import { z } from "zod";

loadEnv({ path: ".env", override: false });
const logger = pino({ level: process.env.LOG_LEVEL || "info" });

const openaiApiKey = process.env.OPENAI_API_KEY;
const tavilyApiKey = process.env.TAVILY_API_KEY;
const defaultModel = process.env.OPENAI_MODEL || "gpt-4o-mini";
const allowMock = process.env.ALLOW_MOCK_RESPONSES !== "0";

const openai = openaiApiKey ? new OpenAI({ apiKey: openaiApiKey }) : null;
const tvly = tavilyApiKey ? tavily({ apiKey: tavilyApiKey }) : null;

type Source = { id: number; title?: string; url?: string; snippet?: string };

const requestSchema = z.object({
  query: z.string().min(3, "query is required"),
  useSearch: z.boolean().optional().default(true),
  maxResults: z.number().int().min(1).max(10).optional().default(5),
  model: z.string().optional(),
  systemPrompt: z.string().optional(),
});

function detectLanguage(text: string): "zh" | "en" | "other" {
  if (/[\u4e00-\u9fff]/.test(text)) return "zh";
  if (/[a-zA-Z]/.test(text)) return "en";
  return "other";
}

function buildContext(sources: Source[], answer?: string) {
  if (!sources.length) return "";
  const lines = sources.map(s => `[${s.id}] ${s.title ?? "untitled"} — ${s.snippet ?? ""} (${s.url ?? "no-url"})`);
  const answerLine = answer ? `\nTavily suggested answer: ${answer}` : "";
  return `${lines.join("\n")}${answerLine}`;
}

async function runSearch(query: string, maxResults: number) {
  if (!tvly) {
    if (allowMock) {
      return {
        results: [
          { title: "Mock source", url: "https://example.com/mock", content: `Mock content for ${query}` },
          { title: "Secondary mock", url: "https://example.com/mock-2", content: "Second mock result" },
        ],
        answer: "This is a mock search answer because TAVILY_API_KEY is not set.",
      };
    }
    throw new Error("TAVILY_API_KEY not configured.");
  }

  const result = await tvly.search(query, {
    max_results: maxResults,
    search_depth: "advanced",
    include_answer: true,
    include_raw_content: false,
  });

  return result;
}

async function runOpenAI(params: { query: string; context: string; model?: string; systemPrompt?: string }) {
  const { query, context, model, systemPrompt } = params;
  const language = detectLanguage(query);
  if (!openai) {
    if (allowMock) {
      return {
        text:
          language === "zh"
            ? `[MOCK] ${query} (OPENAI_API_KEY not set, returning sample answer in Chinese)`
            : `[MOCK] ${query} (OPENAI_API_KEY not set, returning sample answer)`,
        raw: { mock: true },
      };
    }
    throw new Error("OPENAI_API_KEY not configured.");
  }

  const messages: any[] = [
    {
      role: "system",
      content:
        systemPrompt ??
        "You are a retrieval-augmented assistant. Answer concisely in the same language as the user query. If sources are provided, cite their indices like [1][2].",
    },
    context
      ? {
          role: "system",
          content: `Here are search results in format [index] summary (URL). Always cite relevant indices in your answer.\n${context}`,
        }
      : undefined,
    { role: "user", content: query },
  ].filter(Boolean) as OpenAI.Chat.Completions.ChatCompletionMessageParam[];

  const completion = await openai.chat.completions.create({
    model: model || defaultModel,
    messages,
  });

  return {
    text: completion.choices[0]?.message?.content?.trim() ?? "",
    raw: completion,
  };
}

export const app = express();
app.use(express.json({ limit: "1mb" }));

app.get("/ping", (_req, res) => {
  res.json({ ok: true, ts: new Date().toISOString() });
});

app.post("/invoke", async (req, res) => {
  const parsed = requestSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: { code: "INVALID_BODY", message: parsed.error.issues[0]?.message ?? "Invalid body" } });
  }

  const { query, useSearch, maxResults, model, systemPrompt } = parsed.data;
  const started = Date.now();
  try {
    const searchData = useSearch ? await runSearch(query, maxResults) : null;
    const sources: Source[] =
      searchData?.results?.map((r: any, idx: number) => ({
        id: idx + 1,
        title: r.title,
        url: r.url,
        snippet: r.content?.slice(0, 280),
      })) ?? [];
    const context = searchData ? buildContext(sources, (searchData as any).answer) : "";

    const ai = await runOpenAI({ query, context, model, systemPrompt });

    return res.json({
      ok: true,
      text: ai.text,
      sources,
      searchAnswer: (searchData as any)?.answer,
      usedSearch: useSearch,
      latencyMs: Date.now() - started,
      model: model || defaultModel,
      mock: !openaiApiKey || (useSearch && !tavilyApiKey),
    });
  } catch (err: any) {
    logger.error({ err }, "invoke failed");
    return res.status(500).json({
      error: { code: "AGENT_ERROR", message: err?.message || "Agent failed" },
    });
  }
});

export function startServer() {
  const port = Number(process.env.PORT || "8787");
  const server = app.listen(port, () => {
    logger.info({ port }, "websearch agent ready");
  });
  return server;
}
