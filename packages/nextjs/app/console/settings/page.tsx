"use client";

import { useEffect, useState } from "react";
import { PixelBadge, PixelButton, PixelCard, PixelInput } from "~~/components/ui/pixel";
import { WebhookEndpoint } from "~~/types/api";

export default function SettingsPage() {
  const [hooks, setHooks] = useState<WebhookEndpoint[]>([]);
  const [url, setUrl] = useState("");
  const [events, setEvents] = useState("invoke_succeeded,invoke_failed,budget_exceeded");
  const [secret, setSecret] = useState("");
  const [error, setError] = useState<string>();
  const [orgId, setOrgId] = useState<string>();
  const [testEvent, setTestEvent] = useState("invoke_succeeded");
  const [testing, setTesting] = useState(false);

  const load = async () => {
    const me = await fetch("/api/v1/auth/me");
    if (me.ok) {
      const data = await me.json();
      setOrgId(data.activeOrg?.id);
    }
    const res = await fetch("/api/v1/webhooks");
    if (res.ok) {
      const data = await res.json();
      setHooks(data.webhooks || []);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const create = async () => {
    try {
      if (!orgId) throw new Error("No org selected");
      const body = { orgId, url, events: events.split(",").map(e => e.trim()), secret: secret || "dev-secret" };
      const res = await fetch("/api/v1/webhooks", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(await res.text());
      await load();
      setUrl("");
    } catch (e: any) {
      setError(e.message);
    }
  };

  const sendTest = async () => {
    if (!orgId) return;
    setTesting(true);
    setError(undefined);
    try {
      const res = await fetch("/api/v1/webhooks/test", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ orgId, event: testEvent }),
      });
      if (!res.ok) throw new Error(await res.text());
    } catch (e: any) {
      setError(e.message);
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="p-6 md:p-8 flex flex-col gap-5">
      <div className="flex items-center justify-between flex-wrap gap-3 animate-rise">
        <div>
          <PixelBadge>Settings</PixelBadge>
          <h1 className="text-3xl font-bold">Account & org settings</h1>
          <p className="text-sm text-neutral-600">Webhooks, audit, and delivery diagnostics.</p>
        </div>
        <PixelBadge className="tag-muted">{hooks.length} endpoints</PixelBadge>
      </div>
      {error && <div className="text-sm text-red-600">{error}</div>}
      <div className="grid lg:grid-cols-[1.1fr_1fr] gap-4">
        <PixelCard className="p-5 flex flex-col gap-3 animate-rise">
          <div className="font-semibold">Webhook endpoints</div>
          <div className="text-xs text-neutral-600">Set URL, events, and shared secret for signature verification.</div>
          <div className="flex flex-col md:flex-row gap-2">
            <PixelInput placeholder="https://example.com/webhook" value={url} onChange={e => setUrl(e.target.value)} />
            <PixelInput placeholder="events" value={events} onChange={e => setEvents(e.target.value)} />
          </div>
          <div className="flex flex-col md:flex-row gap-2">
            <PixelInput placeholder="secret" value={secret} onChange={e => setSecret(e.target.value)} />
            <PixelButton onClick={create} className="shine">
              Add
            </PixelButton>
          </div>
        </PixelCard>

        <PixelCard className="p-5 flex flex-col gap-3 animate-rise">
          <div className="font-semibold">Send a test event</div>
          <div className="text-xs text-neutral-600">Verifies delivery & signature. Uses your active org.</div>
          <div className="flex flex-col md:flex-row gap-2">
            <PixelInput placeholder="event name" value={testEvent} onChange={e => setTestEvent(e.target.value)} />
            <PixelButton onClick={sendTest} disabled={testing || !orgId}>
              {testing ? "Sending..." : "Send test"}
            </PixelButton>
          </div>
        </PixelCard>
      </div>

      <PixelCard className="p-5 animate-rise">
        <div className="font-semibold mb-2">Registered endpoints</div>
        <div className="grid md:grid-cols-2 gap-3">
          {hooks.map(h => (
            <div key={h.id} className="border border-black p-3 flex flex-col gap-2 hover-lift">
              <div className="font-mono text-xs break-all">{h.url}</div>
              <div className="text-xs text-neutral-700">
                Events: {Array.isArray(h.events) ? h.events.join(",") : JSON.stringify(h.events)}
              </div>
              <div className="text-xs text-neutral-500">
                Active: {h.active ? "yes" : "no"} · Updated {new Date(h.updatedAt).toLocaleString()}
              </div>
            </div>
          ))}
          {hooks.length === 0 && <div className="text-xs text-neutral-600">No webhooks yet.</div>}
        </div>
      </PixelCard>
    </div>
  );
}
