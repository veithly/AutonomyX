import { useAuthStore } from "../store/authStore";
import { apiFetch } from "./http";
import {
  Agent,
  AgentPricing,
  AgentStats,
  AgentWithMeta,
  InvocationOutput,
  PaymentRequiredResponse,
  PaymentSession,
} from "~~/types/api";

// Backend returns agent records either nested under `agent` or flattened with
// pricing/stats alongside the agent fields. Normalize to a single shape so UI
// code can safely access `item.agent.*` without runtime errors.
const normalizeAgents = (items: any[] = []): AgentWithMeta[] =>
  items.map(item => {
    const agent = (item as any).agent ?? (item as Agent);
    const { pricing, stats, owner, score, ratingAvg, ratingCount, identityVerified } = item as any;
    return {
      agent: { ...agent, identityVerified },
      pricing,
      stats,
      owner,
      score,
      ratingAvg,
      ratingCount,
    } as AgentWithMeta;
  });

export const listPublicAgents = async (params?: {
  category?: string;
  sort?: string;
  limit?: number;
  offset?: number;
  search?: string;
  q?: string;
  minPrice?: string;
  maxPrice?: string;
  tokenSymbol?: string;
}) => {
  const res = await apiFetch<{ agents: any[]; total: number }>("/api/v1/public/agents", {
    method: "GET",
    query: params,
  });
  return { ...res, agents: normalizeAgents(res.agents) } as { agents: AgentWithMeta[]; total: number };
};

export const getPublicAgent = (agentId: string) =>
  apiFetch<{
    agent: Agent;
    pricing?: AgentPricing;
    stats?: AgentStats;
    owner?: { orgName?: string };
    rating?: { avg: number; count: number };
  }>(`/api/v1/public/agents/${agentId}`, {
    method: "GET",
  });

export type InvokeRequest = {
  agentId: string;
  payload: any;
  sessionId?: string;
  paymentTxHash?: string;
  callerContext?: {
    type: "USER" | "ORG" | "AGENT";
    id: string;
    orgId?: string;
  };
};

export const invokeAgent = async (input: InvokeRequest): Promise<InvocationOutput | PaymentRequiredResponse> => {
  try {
    return await apiFetch<InvocationOutput | PaymentRequiredResponse>("/api/v1/invoke", {
      method: "POST",
      body: JSON.stringify(input),
    });
  } catch (err: any) {
    // When server returns 402, apiFetch would throw; so handle manually:
    const token = useAuthStore.getState().accessToken;
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL || ""}/api/v1/invoke`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(input),
    });
    const json = await res.json();
    if (res.status === 402) return json as PaymentRequiredResponse;
    throw new Error(json?.error?.message || err?.message || res.statusText);
  }
};

export const getPaymentSession = (sessionId: string) =>
  apiFetch<{ session: PaymentSession }>(`/api/v1/payment-sessions/${sessionId}`, { method: "GET" });

export const listAgents = async (orgId: string, status?: string) => {
  const res = await apiFetch<{ agents: any[] }>("/api/v1/agents", {
    method: "GET",
    query: { orgId, status },
  });
  return { ...res, agents: normalizeAgents(res.agents) } as { agents: AgentWithMeta[] };
};

export const getAgent = (agentId: string) =>
  apiFetch<{ agent: Agent; pricing?: AgentPricing; stats?: AgentStats; rating?: { avg: number; count: number } }>(
    `/api/v1/agents/${agentId}`,
    {
      method: "GET",
    },
  );

export const pingAgent = (agentId: string) =>
  apiFetch<{ agentId: string; ok: boolean; latencyMs?: number; detail?: string; checkedAt: string }>(
    `/api/v1/agents/${agentId}/ping`,
    { method: "GET" },
  );

export const createAgent = (payload: any) =>
  apiFetch<{ agent: Agent; pricing?: AgentPricing }>("/api/v1/agents", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updateAgent = (agentId: string, patch: any) =>
  apiFetch<{ agent: Agent; pricing?: AgentPricing }>(`/api/v1/agents/${agentId}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });

export const mintIdentity = (
  agentId: string,
  payload?: { txHash?: string; tokenId?: string; contract?: string; chainId?: number },
) =>
  apiFetch<{ identity: { chainId?: number; contract?: string; tokenId?: string; verified: boolean; txHash?: string } }>(
    `/api/v1/agents/${agentId}/identity`,
    { method: "POST", body: payload ? JSON.stringify(payload) : undefined },
  );

export const getIdentity = (agentId: string) =>
  apiFetch<{ identity: { chainId?: number; contract?: string; tokenId?: string; verified: boolean } }>(
    `/api/v1/agents/${agentId}/identity`,
    { method: "GET" },
  );

export const deleteAgent = (agentId: string) =>
  apiFetch<{ ok: boolean }>(`/api/v1/agents/${agentId}`, {
    method: "DELETE",
  });

export const adminDeleteAgent = (agentId: string) =>
  apiFetch<{ ok: boolean }>(`/api/v1/admin/agents/${agentId}`, {
    method: "DELETE",
  });
