import { ApiKey } from "~~/types/api";

export async function listApiKeys() {
  const res = await fetch("/api/v1/api-keys");
  if (!res.ok) throw new Error("Failed to load api keys");
  return (await res.json()) as { apiKeys: ApiKey[] };
}

export async function createApiKey(orgId?: string, scopes?: string[], expiresAt?: string) {
  const res = await fetch("/api/v1/api-keys", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ orgId, scopes, expiresAt }),
  });
  if (!res.ok) throw new Error("Failed to create api key");
  return (await res.json()) as { apiKey: ApiKey };
}

export async function updateApiKey(id: string, data: Partial<ApiKey>) {
  const res = await fetch(`/api/v1/api-keys/${id}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Failed to update api key");
  return (await res.json()) as { apiKey: ApiKey };
}

export async function revokeApiKey(id: string) {
  const res = await fetch("/api/v1/api-keys/revoke", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ id }),
  });
  if (!res.ok) throw new Error("Failed to revoke api key");
  return (await res.json()) as { ok: boolean };
}
