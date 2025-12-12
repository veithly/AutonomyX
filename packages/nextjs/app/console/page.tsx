"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Stickers } from "~~/components/ui/Stickers";
import { PixelBadge, PixelButton, PixelCard, StatTile } from "~~/components/ui/pixel";
import { useAuth } from "~~/hooks/useAuth";
import { listAgents } from "~~/services/api/agents";
import { getAnalytics } from "~~/services/api/analytics";
import { getBillingSummary } from "~~/services/api/billing";
import { useAuthStore } from "~~/services/store/authStore";
import { AgentWithMeta, AnalyticsOverview, BillingSummary } from "~~/types/api";

export default function ConsoleDashboard() {
  const { loginWallet, loading: authLoading, error: authError } = useAuth();
  const activeOrg = useAuthStore(state => state.activeOrg);
  const user = useAuthStore(state => state.user);
  const accessToken = useAuthStore(state => state.accessToken);

  const [agents, setAgents] = useState<AgentWithMeta[]>([]);
  const [billing, setBilling] = useState<BillingSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [analytics, setAnalytics] = useState<AnalyticsOverview | null>(null);
  const range: "7d" | "30d" = "7d";

  useEffect(() => {
    // clear stale errors when auth state changes
    setError(undefined);
  }, [user, authLoading]);

  useEffect(() => {
    const run = async () => {
      if (!activeOrg || !accessToken) return;
      try {
        setLoading(true);
        const res = await listAgents(activeOrg.id);
        setAgents(res.agents || []);
        const bill = await getBillingSummary(activeOrg.id);
        setBilling(bill);
        const an = await getAnalytics(range, activeOrg.id);
        setAnalytics(an);
      } catch (err: any) {
        setError(err?.message || "Failed to load dashboard");
      } finally {
        setLoading(false);
      }
    };
    run();
  }, [activeOrg, accessToken, range]);

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center animate-rise">
        <div className="mb-6 transform rotate-6 animate-pixel-bounce">
          <Stickers.Sparkle size={64} />
        </div>
        <h2 className="text-3xl font-black uppercase mb-4 font-pixel text-[var(--px-black)]">Welcome to AutonomyX</h2>
        <p className="text-lg text-neutral-600 dark:text-neutral-400 mb-8 max-w-md font-medium">
          Connect your wallet to manage your AI agents, track revenue, and configure access controls.
        </p>
        <PixelButton
          onClick={loginWallet}
          disabled={authLoading}
          className="text-lg px-8 py-4 shadow-[6px_6px_0px_var(--px-outline)] font-pixel"
        >
          {authLoading ? "Connecting..." : "Connect Wallet"}
        </PixelButton>
        {authError && (
          <p className="text-red-600 font-bold mt-4 bg-red-50 px-4 py-2 border-2 border-red-200">{authError}</p>
        )}
      </div>
    );
  }

  if (!activeOrg) {
    return (
      <div className="p-8 text-center border-2 border-[var(--px-outline)] border-dashed bg-[var(--px-soft)]">
        <Stickers.Loading className="mx-auto mb-4" />
        <p className="font-bold text-lg font-pixel text-[var(--px-black)]">Setting up your organization...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8 animate-rise">
      <div className="flex items-center justify-between border-b-2 border-[var(--px-outline)] pb-6">
        <div>
          <h1 className="text-4xl font-black uppercase mb-2 font-pixel text-[var(--px-black)]">Dashboard</h1>
          <div className="flex items-center gap-2 text-neutral-600 dark:text-neutral-400 font-medium">
            <span className="w-2 h-2 bg-green-500 border border-[var(--px-outline)] animate-pulse"></span>
            <span>{activeOrg.name}</span>
            <span className="text-neutral-400">/</span>
            <span className="font-mono text-xs bg-[var(--px-soft)] px-1 border border-[var(--px-outline)]">
              {activeOrg.id}
            </span>
          </div>
        </div>
        <Link href="/console/agents/new">
          <PixelButton className="shadow-[4px_4px_0px_var(--px-outline)] font-pixel">
            <Stickers.Sparkle className="inline mr-2" size={16} /> Create Agent
          </PixelButton>
        </Link>
      </div>

      {error && (
        <div className="bg-red-50 border-2 border-red-500 text-red-700 p-4 font-bold flex items-center gap-3 shadow-[4px_4px_0px_#ef4444]">
          <Stickers.Cross />
          {error}
        </div>
      )}

      <div className="grid md:grid-cols-4 gap-6">
        <StatTile
          label="Total Revenue"
          value={
            loading
              ? "..."
              : `$${Number.parseFloat((billing?.metrics?.totalRevenue as any) ?? 0).toFixed(2)}`
          }
          dark
        />
        <StatTile label="Active Agents" value={loading ? "..." : agents.length} />
        <StatTile label="Total Invocations" value={loading ? "..." : analytics?.totalCalls || 0} />
        <StatTile
          label="P99 Latency"
          value={loading ? "..." : (analytics?.p99LatencyMs ? `${analytics.p99LatencyMs}ms` : "N/A")}
        />
      </div>

      <div className="grid md:grid-cols-3 gap-8">
        <div className="md:col-span-2 flex flex-col gap-6">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold uppercase flex items-center gap-2 text-[var(--px-black)]">
              <Stickers.ArrowRight size={20} />
              Your Agents
            </h2>
            <Link
              href="/console/agents"
              className="text-sm font-bold underline hover:text-neutral-600 dark:hover:text-neutral-400 text-[var(--px-black)]"
            >
              View All
            </Link>
          </div>

          {loading ? (
            <div className="py-12 text-center opacity-50 text-[var(--px-black)]">
              <Stickers.Loading className="mx-auto mb-2" />
              <div>Loading agents...</div>
            </div>
          ) : agents.length === 0 ? (
            <PixelCard className="p-8 text-center border-dashed bg-[var(--px-soft)]">
              <p className="text-neutral-600 dark:text-neutral-400 font-medium mb-4">
                You haven&apos;t created any agents yet.
              </p>
              <Link href="/console/agents/new">
                <PixelButton variant="secondary">Create your first Agent</PixelButton>
              </Link>
            </PixelCard>
          ) : (
            <div className="grid gap-4">
              {agents.slice(0, 3).map(row => {
                const agent = (row as any).agent ?? row;
                const stats = (row as any).stats;
                const name = (agent?.name || "Agent").toString();
                const status = agent?.status || "ACTIVE";
                return (
                  <Link key={agent.id} href={`/console/agents/${agent.id}`}>
                    <PixelCard className="p-4 hover:bg-[var(--px-soft)] flex items-center justify-between group transition-all border-2 shadow-[4px_4px_0px_var(--px-outline)] text-[var(--px-black)]">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 bg-[var(--px-black)] text-[var(--px-white)] flex items-center justify-center font-bold text-lg border-2 border-[var(--px-outline)] group-hover:translate-x-1 transition-transform">
                          {name.substring(0, 1)}
                        </div>
                        <div>
                          <div className="font-bold text-lg group-hover:underline">{name}</div>
                          <div className="text-xs font-mono text-neutral-500 dark:text-neutral-400">
                            {agent.endpointUrl ?? "Custom endpoint"}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <PixelBadge
                          className={
                            status === "ACTIVE"
                              ? "bg-green-100 text-green-800 border-green-800"
                              : "bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400"
                          }
                        >
                          {status}
                        </PixelBadge>
                        <div className="text-right">
                          <div className="font-mono font-bold">{stats?.totalCalls ?? 0} calls</div>
                          <div className="text-xs text-neutral-500 dark:text-neutral-400 font-mono">Total</div>
                        </div>
                        <Stickers.ArrowRight className="opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                    </PixelCard>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-6">
          <h2 className="text-2xl font-bold uppercase flex items-center gap-2 text-[var(--px-black)]">
            <Stickers.Star size={20} />
            Quick Actions
          </h2>
          <div className="grid gap-4">
            <Link href="/console/api-keys">
              <PixelButton
                variant="secondary"
                className="w-full text-left justify-start h-auto py-4 hover:bg-[var(--px-soft)]"
              >
                <div className="font-bold text-sm">Manage API Keys</div>
                <div className="text-xs font-normal text-neutral-600 dark:text-neutral-400 mt-1">
                  Create and revoke keys
                </div>
              </PixelButton>
            </Link>
            <Link href="/console/billing">
              <PixelButton
                variant="secondary"
                className="w-full text-left justify-start h-auto py-4 hover:bg-[var(--px-soft)]"
              >
                <div className="font-bold text-sm">Billing Settings</div>
                <div className="text-xs font-normal text-neutral-600 dark:text-neutral-400 mt-1">
                  Top up balance & invoices
                </div>
              </PixelButton>
            </Link>
            <Link href="https://docs.autonomyx.com" target="_blank">
              <PixelButton
                variant="ghost"
                className="w-full text-left justify-start h-auto py-4 border-dashed border-2"
              >
                <div className="font-bold text-sm">Read Documentation</div>
                <div className="text-xs font-normal text-neutral-600 dark:text-neutral-400 mt-1">
                  Integration guides & API ref
                </div>
              </PixelButton>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
