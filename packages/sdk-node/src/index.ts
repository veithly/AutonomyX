import fetch from "node-fetch";

export type AutonomyClientOptions = {
  baseUrl?: string;
  apiKey?: string;
  orgId?: string;
};

export class AutonomyClient {
  baseUrl: string;
  apiKey?: string;
  orgId?: string;

  constructor(opts: AutonomyClientOptions) {
    this.baseUrl = opts.baseUrl || "https://autonomy.local/api/v1";
    this.apiKey = opts.apiKey;
    this.orgId = opts.orgId;
  }

  private headers() {
    const h: Record<string, string> = { "content-type": "application/json" };
    if (this.apiKey) h["x-api-key"] = this.apiKey;
    if (this.orgId) h["x-org-id"] = this.orgId;
    return h;
  }

  async invoke(agentId: string, payload: any) {
    const res = await fetch(`${this.baseUrl}/invoke`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({ agentId, payload }),
    });
    if (!res.ok) throw new Error(`invoke failed ${res.status}`);
    return res.json();
  }

  async createPaymentSession(agentId: string, payload: any) {
    return this.invoke(agentId, payload);
  }

  async listAgents() {
    const res = await fetch(`${this.baseUrl}/public/agents`, { headers: this.headers() });
    if (!res.ok) throw new Error("list agents failed");
    return res.json();
  }

  async submitRating(agentId: string, score: number, comment?: string, invocationId?: string) {
    const res = await fetch(`${this.baseUrl}/ratings`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({ agentId, score, comment, invocationId }),
    });
    if (!res.ok) throw new Error("rating failed");
    return res.json();
  }
}

export default AutonomyClient;
