import { OpenAI } from "openai";

type InvokeResult = { text: string; raw?: any };

const openaiApiKey = process.env.OPENAI_API_KEY;
const openaiModel = process.env.OPENAI_MODEL || "gpt-4o-mini";

export async function invokeAgent(params: {
  endpointType: "HTTP" | "MANAGED";
  endpointUrl?: string;
  endpointAuthType?: string;
  endpointAuthConfig?: any;
  payload: any;
}): Promise<InvokeResult> {
  if (process.env.NODE_ENV === "test") {
    return { text: "test-response", raw: { echo: params.payload } };
  }
  if (params.endpointType === "MANAGED") {
    if (!openaiApiKey) throw new Error("OPENAI_API_KEY not configured for managed agent");
    const client = new OpenAI({ apiKey: openaiApiKey });
    const prompt = typeof params.payload === "object" ? JSON.stringify(params.payload) : String(params.payload ?? "");
    const completion = await client.chat.completions.create({
      model: openaiModel,
      messages: [
        { role: "system", content: "You are an AI Agent responder. Keep answers concise." },
        { role: "user", content: prompt },
      ],
    });
    const text = completion.choices[0]?.message?.content ?? "";
    return { text, raw: completion };
  }

  if (!params.endpointUrl) throw new Error("endpointUrl required for HTTP agent");

  const headers: Record<string, string> = { "content-type": "application/json" };
  if (
    params.endpointAuthType === "API_KEY" &&
    params.endpointAuthConfig?.headerName &&
    params.endpointAuthConfig?.apiKeyValue
  ) {
    headers[params.endpointAuthConfig.headerName] = params.endpointAuthConfig.apiKeyValue;
  } else if (params.endpointAuthType === "BEARER_TOKEN" && params.endpointAuthConfig?.token) {
    headers.Authorization = `Bearer ${params.endpointAuthConfig.token}`;
  }

  const resp = await fetch(params.endpointUrl, {
    method: "POST",
    headers,
    body: JSON.stringify(params.payload ?? {}),
  });

  if (!resp.ok) {
    const body = await resp.text();
    throw new Error(`Agent HTTP call failed: ${resp.status} ${body}`);
  }

  const data = await resp.json().catch(() => ({}));
  const text = data?.text ?? data?.result ?? JSON.stringify(data);
  return { text, raw: data };
}
