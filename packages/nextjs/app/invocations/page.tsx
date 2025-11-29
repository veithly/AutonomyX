"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { parseUnits } from "viem";
import { useAccount, usePublicClient, useSwitchChain, useWriteContract } from "wagmi";
import { PixelBadge, PixelButton, PixelCard } from "~~/components/ui/pixel";
import deployedContracts from "~~/contracts/deployedContracts";
import { getBlockExplorerTxLink } from "~~/utils/scaffold-eth/networks";

type InvocationRow = {
  id: string;
  agentId: string;
  agentName?: string;
  identityTokenId?: string;
  identityContract?: string;
  callerRef: string;
  status: string;
  latencyMs?: number | null;
  startedAt: string;
  finishedAt?: string | null;
  errorCode?: string | null;
  paymentTxHash?: string;
  receiptTxHash?: string;
  receiptId?: string;
  requestPayload?: any;
  requestHash?: string;
  price?: string;
  decimals?: number;
  chainId?: number;
  tokenAddress?: string;
};

export default function InvocationsPage() {
  const [rows, setRows] = useState<InvocationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "success" | "failed" | "pending">("all");
  const [replayStatus, setReplayStatus] = useState<Record<string, string>>({});
  const [receiptStatus, setReceiptStatus] = useState<Record<string, string>>({});
  const { chainId: connectedChainId } = useAccount();
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync } = useWriteContract();
  const publicClient = usePublicClient();

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/v1/invocations?limit=50");
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      setRows(data.invocations || []);
    } catch (e: any) {
      setError(e.message || "Failed to load invocations");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const stats = useMemo(() => {
    const success = rows.filter(r => r.status === "SUCCESS").length;
    const failed = rows.filter(r => r.status === "FAILED").length;
    return { total: rows.length, success, failed, pending: rows.length - success - failed };
  }, [rows]);

  const filtered = useMemo(
    () =>
      rows.filter(r => {
        const matchText =
          r.agentName?.toLowerCase().includes(search.toLowerCase()) ||
          r.callerRef.toLowerCase().includes(search.toLowerCase()) ||
          r.agentId.toLowerCase().includes(search.toLowerCase());
        const matchStatus =
          statusFilter === "all" ||
          (statusFilter === "success" && r.status === "SUCCESS") ||
          (statusFilter === "failed" && r.status === "FAILED") ||
          (statusFilter === "pending" && r.status !== "SUCCESS" && r.status !== "FAILED");
        return matchText && matchStatus;
      }),
    [rows, search, statusFilter],
  );

  const copy = (text?: string) => text && navigator?.clipboard?.writeText(text);

  const copyCurl = (payload: any) => {
    const body = typeof payload === "string" ? payload : JSON.stringify(payload ?? {}, null, 2);
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const curl = `curl -X POST ${origin}/api/v1/invoke -H \"Content-Type: application/json\" -d '${body}'`;
    copy(curl);
  };

  const replay = async (row: InvocationRow) => {
    setReplayStatus(prev => ({ ...prev, [row.id]: "Running..." }));
    try {
      const res = await fetch("/api/v1/invoke", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(row.requestPayload || {}),
      });
      if (!res.ok) throw new Error(await res.text());
      setReplayStatus(prev => ({ ...prev, [row.id]: "Queued ✅" }));
    } catch (e: any) {
      setReplayStatus(prev => ({ ...prev, [row.id]: e.message || "Failed" }));
    }
  };

  const renderTx = (hash?: string, chainId?: number) => {
    if (!hash) return <span className="text-neutral-500">-</span>;
    const link = chainId ? getBlockExplorerTxLink(chainId, hash) : "";
    return (
      <div className="flex items-center gap-2">
        {link ? (
          <a className="underline text-xs break-all" href={link} target="_blank" rel="noreferrer">
            {hash}
          </a>
        ) : (
          <span className="text-xs break-all">{hash}</span>
        )}
        <PixelButton variant="ghost" onClick={() => copy(hash)}>
          Copy
        </PixelButton>
      </div>
    );
  };

  const recordReceipt = async (row: InvocationRow) => {
    if (!row.paymentTxHash || row.receiptTxHash) return;
    if (!row.chainId || !row.tokenAddress || !row.price || !row.requestHash) {
      setReceiptStatus(prev => ({ ...prev, [row.id]: "Missing data" }));
      return;
    }
    const registry = (deployedContracts as any)?.[row.chainId]?.AgentReceiptRegistry;
    if (!registry) {
      setReceiptStatus(prev => ({ ...prev, [row.id]: "No registry" }));
      return;
    }
    try {
      setReceiptStatus(prev => ({ ...prev, [row.id]: "Recording..." }));
      if (connectedChainId !== row.chainId) {
        await switchChainAsync({ chainId: row.chainId });
      }
      const txHash = await writeContractAsync({
        abi: registry.abi as any,
        address: registry.address as `0x${string}`,
        functionName: "recordReceipt",
        args: [
          BigInt(row.identityTokenId || "0"),
          row.callerRef as `0x${string}`,
          row.tokenAddress as `0x${string}`,
          parseUnits(row.price, row.decimals ?? 18),
          row.requestHash as `0x${string}`,
          row.paymentTxHash as `0x${string}`,
        ],
      });
      if (publicClient) {
        await publicClient.waitForTransactionReceipt({ hash: txHash as `0x${string}` });
      }
      setReceiptStatus(prev => ({ ...prev, [row.id]: "Recorded. Refresh list" }));
    } catch (e: any) {
      setReceiptStatus(prev => ({ ...prev, [row.id]: e?.message || "Failed" }));
    }
  };

  return (
    <div className="section-max px-4 py-8 flex flex-col gap-4">
      <div className="flex items-center justify-between flex-wrap gap-3 animate-rise">
        <div>
          <PixelBadge>Observability</PixelBadge>
          <h1 className="text-3xl font-bold">Recent Invocations</h1>
          <p className="text-sm text-neutral-600">Payment & receipt hashes, request payloads, and replay tools.</p>
        </div>
        <div className="flex items-center gap-3">
          <a
            className="text-sm underline"
            href="/api/v1/exports/invocations?limit=500"
            target="_blank"
            rel="noreferrer"
          >
            Download CSV
          </a>
          <PixelButton variant="secondary" onClick={load}>
            Refresh
          </PixelButton>
        </div>
      </div>

      <div className="grid md:grid-cols-4 gap-3 animate-rise">
        <PixelCard className="p-3">
          <div className="text-xs uppercase">Total</div>
          <div className="text-2xl font-bold">{stats.total}</div>
        </PixelCard>
        <PixelCard className="p-3">
          <div className="text-xs uppercase">Success</div>
          <div className="text-2xl font-bold">{stats.success}</div>
        </PixelCard>
        <PixelCard className="p-3">
          <div className="text-xs uppercase">Failed</div>
          <div className="text-2xl font-bold text-red-600">{stats.failed}</div>
        </PixelCard>
        <PixelCard className="p-3">
          <div className="text-xs uppercase">Pending</div>
          <div className="text-2xl font-bold text-amber-600">{stats.pending}</div>
        </PixelCard>
      </div>

      <PixelCard className="p-4 flex flex-col md:flex-row gap-3 animate-rise">
        <input
          className="pixel-input flex-1"
          placeholder="Search by agent name or caller ref"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <div className="flex gap-2">
          {(["all", "success", "failed", "pending"] as const).map(s => (
            <PixelButton
              key={s}
              variant={statusFilter === s ? "primary" : "secondary"}
              onClick={() => setStatusFilter(s)}
            >
              {s}
            </PixelButton>
          ))}
        </div>
      </PixelCard>

      {loading && <div>Loading...</div>}
      {error && <div className="text-red-600 text-sm">{error}</div>}
      {!loading && !error && (
        <div className="flex flex-col gap-3">
          {filtered.map(r => (
            <PixelCard key={r.id} className="p-4 animate-rise">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <PixelBadge className={r.status === "SUCCESS" ? "tag-muted" : ""}>{r.status}</PixelBadge>
                  <span className="font-semibold">{r.agentName || r.agentId}</span>
                  <span className="text-xs text-neutral-600">Caller: {r.callerRef}</span>
                </div>
                <div className="text-xs text-neutral-600">{new Date(r.startedAt).toLocaleString()}</div>
              </div>
              <div className="grid md:grid-cols-[1.2fr_1.2fr_1fr] gap-3 mt-3">
                <div className="flex flex-col gap-1">
                  <div className="text-xs uppercase">Payment</div>
                  {renderTx(r.paymentTxHash, r.chainId)}
                </div>
                <div className="flex flex-col gap-1">
                  <div className="text-xs uppercase">Receipt</div>
                  {renderTx(r.receiptTxHash, r.chainId)}
                  {r.receiptId && <div className="text-xs text-neutral-600">ReceiptId: {r.receiptId}</div>}
                  {!r.receiptTxHash && r.paymentTxHash && (
                    <PixelButton variant="ghost" onClick={() => recordReceipt(r)}>
                      {receiptStatus[r.id] || "Record receipt (wallet)"}
                    </PixelButton>
                  )}
                </div>
                <div className="flex flex-col gap-1">
                  <div className="text-xs uppercase">Latency</div>
                  <div className="text-sm">{r.latencyMs ?? "-"} ms</div>
                  {r.errorCode && <div className="text-xs text-red-600">Error: {r.errorCode}</div>}
                </div>
              </div>
              <div className="mt-3 grid md:grid-cols-[1fr_0.65fr] gap-3">
                <div className="border border-dashed border-black rounded p-3 bg-[#fafafa]">
                  <div className="flex items-center justify-between mb-2">
                    <div className="text-xs uppercase">Request payload</div>
                    <div className="flex gap-2">
                      <PixelButton variant="ghost" onClick={() => copyCurl(r.requestPayload)}>
                        Copy cURL
                      </PixelButton>
                      <PixelButton
                        variant="ghost"
                        onClick={() => copy(JSON.stringify(r.requestPayload ?? {}, null, 2))}
                      >
                        Copy JSON
                      </PixelButton>
                    </div>
                  </div>
                  <pre className="code-block text-xs overflow-auto max-h-48 bg-[#0f0f0f] text-white">
                    {JSON.stringify(r.requestPayload ?? {}, null, 2)}
                  </pre>
                </div>
                <div className="flex flex-col gap-2">
                  <PixelButton variant="secondary" onClick={() => replay(r)}>
                    {replayStatus[r.id] ? replayStatus[r.id] : "Replay request"}
                  </PixelButton>
                  <PixelButton variant="ghost" onClick={() => copy(r.id)}>
                    Copy invocation id
                  </PixelButton>
                </div>
              </div>
            </PixelCard>
          ))}
        </div>
      )}
    </div>
  );
}
