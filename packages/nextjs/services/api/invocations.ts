import { apiFetch } from "./http";
import { Invocation } from "~~/types/api";

export const listInvocations = (limit = 50, agentId?: string) =>
  apiFetch<{ invocations: Invocation[] }>("/api/v1/invocations", {
    method: "GET",
    query: { limit, agentId },
  });
