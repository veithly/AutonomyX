"use client";

import { useEffect, useState } from "react";
import { PixelBadge, PixelButton, PixelCard, PixelInput } from "~~/components/ui/pixel";
import { createApiKey, listApiKeys, revokeApiKey, updateApiKey } from "~~/services/api/apiKeys";
import { ApiKey } from "~~/types/api";

export default function ApiKeysPage() {
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const [scopesInput, setScopesInput] = useState("invoke,analytics");
  const [expiresInput, setExpiresInput] = useState<string>("");

  const load = async () => {
    try {
      setLoading(true);
      const res = await listApiKeys();
      setKeys(res.apiKeys || []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async () => {
    try {
      const scopes = scopesInput ? scopesInput.split(",").map(s => s.trim()) : undefined;
      const res = await createApiKey(undefined, scopes, expiresInput || undefined);
      setKeys([res.apiKey, ...keys]);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const toggleStatus = async (k: ApiKey) => {
    const next = k.status === "ACTIVE" ? "DISABLED" : "ACTIVE";
    const res = await updateApiKey(k.id, { status: next });
    setKeys(keys.map(item => (item.id === k.id ? res.apiKey : item)));
  };

  const handleRevoke = async (id: string) => {
    await revokeApiKey(id);
    setKeys(keys.filter(k => k.id !== id));
  };

  const copyKey = (k: string) => navigator?.clipboard?.writeText(k);

  return (
    <div className="p-6 md:p-8 flex flex-col gap-5">
      <div className="flex items-center justify-between flex-wrap gap-3 animate-rise">
        <div>
          <PixelBadge>Security</PixelBadge>
          <h1 className="text-3xl font-bold">API Keys</h1>
          <p className="text-sm text-neutral-600">Scope, rotate, and disable programmatic access.</p>
        </div>
      </div>
      {error && <div className="text-sm text-red-600">{error}</div>}
      <PixelCard className="p-5 flex flex-col gap-3 animate-rise">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="font-semibold">Create API Key</div>
          <div className="text-xs text-neutral-600">
            Default scopes: invoke, analytics. Leave expires empty for non-expiring.
          </div>
        </div>
        <div className="flex flex-col md:flex-row gap-2">
          <PixelInput
            placeholder="scopes comma separated"
            value={scopesInput}
            onChange={e => setScopesInput(e.target.value)}
          />
          <PixelInput type="datetime-local" value={expiresInput} onChange={e => setExpiresInput(e.target.value)} />
          <PixelButton onClick={handleCreate} disabled={loading} className="shine">
            Create
          </PixelButton>
        </div>
      </PixelCard>

      <PixelCard className="p-5 animate-rise">
        <div className="flex items-center justify-between mb-3">
          <div className="font-semibold">Existing keys</div>
          <PixelBadge className="tag-muted">{keys.length} keys</PixelBadge>
        </div>
        {loading && <div className="text-sm">Loading...</div>}
        {!loading && keys.length === 0 && <div className="text-sm text-neutral-600">No keys yet.</div>}
        <div className="grid md:grid-cols-2 gap-3">
          {keys.map(k => (
            <div key={k.id} className="border border-black p-3 flex flex-col gap-2 hover-lift">
              <div className="flex items-start justify-between gap-2">
                <div className="font-mono text-xs break-all">{k.key}</div>
                <div className="flex gap-2 flex-wrap justify-end">
                  <PixelBadge className={k.status === "ACTIVE" ? "tag-muted" : ""}>{k.status}</PixelBadge>
                  <PixelButton variant="ghost" onClick={() => copyKey(k.key)}>
                    Copy
                  </PixelButton>
                </div>
              </div>
              <div className="text-xs text-neutral-700 flex gap-3 flex-wrap">
                <span>Created: {new Date(k.createdAt).toLocaleString()}</span>
                {k.expiresAt && <span>Expires: {new Date(k.expiresAt).toLocaleString()}</span>}
                {k.scopes && (
                  <span>Scopes: {Array.isArray(k.scopes) ? k.scopes.join(",") : JSON.stringify(k.scopes)}</span>
                )}
              </div>
              <div className="flex gap-2 flex-wrap">
                <PixelButton variant="secondary" onClick={() => toggleStatus(k)}>
                  {k.status === "ACTIVE" ? "Disable" : "Enable"}
                </PixelButton>
                <PixelButton variant="ghost" onClick={() => handleRevoke(k.id)}>
                  Revoke
                </PixelButton>
              </div>
            </div>
          ))}
        </div>
      </PixelCard>
    </div>
  );
}
