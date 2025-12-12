"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { PaymentRequired } from "~~/components/PaymentRequired";
import { Stickers } from "~~/components/ui/Stickers";
import { PixelBadge, PixelButton, PixelCard, PixelDivider, PixelField } from "~~/components/ui/pixel";
import { createRating, listRatings } from "~~/services/api/ratings";
import { PaymentSession, Rating } from "~~/types/api";

type AgentDetail = {
  agent: { id: string; name: string; description: string; status?: string; identityVerified?: boolean };
  pricing?: {
    pricePerCall: string | number;
    chainId: number;
    tokenAddress: string;
    tokenSymbol?: string;
    decimals?: number;
    freeCalls?: number;
  };
  rating?: { avg: number; count: number };
};

// ... types ...

export default function AgentInvokePage() {
  // ... existing state hooks ...
  const params = useParams<{ id: string }>();
  const agentId = params?.id;

  const [detail, setDetail] = useState<AgentDetail | null>(null);
  const [tokenInfo, setTokenInfo] = useState<{ symbol?: string; decimals?: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();

  const [payloadText, setPayloadText] = useState('{"query": "hi"}');
  const [output, setOutput] = useState<any>(null);
  const [invStatus, setInvStatus] = useState<string>();
  const [paymentSession, setPaymentSession] = useState<PaymentSession | null>(null);
  const [lastTx, setLastTx] = useState<string | null>(null);

  const [ratings, setRatings] = useState<Rating[]>([]);
  const [myScore, setMyScore] = useState<number>(5);
  const [myComment, setMyComment] = useState<string>("");
  const [ratingStatus, setRatingStatus] = useState<string>();

  // ... useEffect load ...
  useEffect(() => {
    if (!agentId) return;
    const load = async () => {
      try {
        const res = await fetch(`/api/v1/public/agents/${agentId}`);
        if (!res.ok) throw new Error(await res.text());
        const json = await res.json();
        setDetail(json);
        setTokenInfo({
          symbol: json.pricing?.tokenSymbol,
          decimals: json.pricing?.decimals,
        });
        const ratingList = await listRatings(agentId, 20);
        setRatings(ratingList.ratings || []);
      } catch (e: any) {
        setError(e.message || "Failed to load agent");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [agentId]);

  // ... existing handlers ...
  const handleInvoke = async (opts?: { sessionId?: string; paymentTxHash?: string }) => {
    setInvStatus("invoking...");
    setOutput(null);
    setLastTx(opts?.paymentTxHash ?? null);
    try {
      let parsed: any = {};
      try {
        parsed = payloadText ? JSON.parse(payloadText) : {};
      } catch {
        setInvStatus("invalid JSON payload");
        return;
      }
      const res = await fetch("/api/v1/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agentId,
          payload: parsed,
          sessionId: opts?.sessionId,
          paymentTxHash: opts?.paymentTxHash,
          callerContext: { type: "USER", id: "web-user" },
        }),
      });
      const json = await res.json();
      if (res.status === 402) {
        setPaymentSession(json.paymentSession as PaymentSession);
        setInvStatus("payment required");
        return;
      }
      if (!res.ok) throw new Error(json?.error?.message || res.statusText);
      setInvStatus("success");
      setOutput(json);
      setPaymentSession(null);
    } catch (e: any) {
      setInvStatus(e.message || "invoke failed");
    }
  };

  const handlePaid = async (tx: string) => {
    setLastTx(tx);
    if (paymentSession) {
      await handleInvoke({ sessionId: paymentSession.id, paymentTxHash: tx });
    }
  };

  const submitRating = async () => {
    if (!agentId) return;
    setRatingStatus("Submitting...");
    try {
      const res = await createRating({ agentId, score: myScore, comment: myComment });
      setRatings(prev => [res.rating, ...prev].slice(0, 20));
      setRatingStatus("Thanks for the feedback!");
      setMyComment("");
    } catch (e: any) {
      setRatingStatus(e?.message || "Failed to submit rating (login required)");
    }
  };

  return (
    <div className="section-max px-4 py-8 space-y-6 animate-rise">
      <div>
        <div className="flex items-center gap-3">
          <h1 className="text-3xl font-black uppercase font-pixel text-[var(--px-black)]">Agent Invoke</h1>
          {detail?.agent.identityVerified && (
            <PixelBadge className="bg-green-200 text-green-800 border-green-800 text-[10px]">On-chain ✓</PixelBadge>
          )}
        </div>
        {agentId && <p className="text-sm text-neutral-600 dark:text-neutral-400 font-mono mt-1">ID: {agentId}</p>}
      </div>

      {loading && (
        <div className="text-sm font-pixel animate-pulse text-[var(--px-black)]">Loading agent details...</div>
      )}
      {error && (
        <div className="bg-red-50 border-2 border-red-500 text-red-700 p-4 font-bold flex items-center gap-3 shadow-[4px_4px_0px_#ef4444]">
          <Stickers.Cross />
          {error}
        </div>
      )}

      {detail && (
        <PixelCard className="p-6">
          <div className="space-y-4">
            <div>
              <div className="text-xl font-bold uppercase text-[var(--px-black)]">{detail.agent.name}</div>
              <div className="text-xs font-mono text-neutral-500 dark:text-neutral-400 uppercase tracking-widest mt-1">
                Agent Description
              </div>
            </div>
            <p className="text-[var(--px-black)] leading-relaxed border-l-2 border-[var(--px-outline)] pl-4 bg-[var(--px-soft)] p-2">
              {detail.agent.description}
            </p>

            <PixelDivider />

            {detail.pricing && (
              <div className="text-sm text-[var(--px-black)] font-mono bg-[var(--px-soft)] p-3 border-2 border-[var(--px-outline)]">
                {(() => {
                  const envFree = Number(
                    process.env.NEXT_PUBLIC_FREE_CALLS_DEFAULT || process.env.FREE_CALLS_DEFAULT || 1,
                  );
                  const free = detail.pricing.freeCalls ?? envFree ?? 1;
                  return (
                    <div className="grid gap-1">
                      <div className="font-bold uppercase">Pricing Model</div>
                      <div>
                        Cost: {detail.pricing.pricePerCall} {tokenInfo?.symbol || ""} (decimals{" "}
                        {tokenInfo?.decimals ?? 18})
                      </div>
                      <div>Chain: {detail.pricing.chainId}</div>
                      <div>Token: {detail.pricing.tokenAddress}</div>
                      <div className="text-green-600">Free calls included: {free}</div>
                    </div>
                  );
                })()}
              </div>
            )}
            {detail.rating && (
              <div className="text-sm text-[var(--px-black)] flex items-center gap-2">
                <Stickers.Star size={16} />
                Rating: <span className="font-bold">{detail.rating.avg.toFixed(1)}</span> ({detail.rating.count}{" "}
                reviews)
              </div>
            )}
          </div>
        </PixelCard>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        <div className="space-y-4">
          <PixelField label="Payload (JSON)">
            <textarea
              className="pixel-textarea w-full min-h-[200px] font-mono text-sm"
              value={payloadText}
              onChange={e => setPayloadText(e.target.value)}
            />
          </PixelField>

          <div className="flex items-center justify-between">
            <div className="text-sm text-[var(--px-black)] font-mono uppercase">
              {invStatus && <span>Status: {invStatus}</span>}
            </div>
            <PixelButton onClick={() => handleInvoke()} className="shadow-[4px_4px_0px_var(--px-outline)]">
              <Stickers.Sparkle className="inline mr-2" size={16} />
              Invoke Agent
            </PixelButton>
          </div>

          {lastTx && (
            <div className="text-xs text-green-700 break-all bg-green-50 p-2 border border-green-200 font-mono">
              Paid Tx: {lastTx}
            </div>
          )}
        </div>

        <div className="space-y-4">
          {paymentSession && (
            <div className="animate-pixel-bounce">
              <PixelCard className="p-4 border-2 border-yellow-500 bg-yellow-50 text-black">
                <div className="font-bold uppercase mb-2 flex items-center gap-2">
                  <Stickers.Star size={16} /> Payment Required
                </div>
                <PaymentRequired session={paymentSession} onPaid={handlePaid} />
              </PixelCard>
            </div>
          )}

          {output && (
            <PixelCard className="p-0 overflow-hidden">
              <div className="bg-[var(--px-black)] text-[var(--px-white)] p-2 text-xs font-bold uppercase border-b-2 border-[var(--px-outline)]">
                Agent Output
              </div>
              <pre className="text-xs whitespace-pre-wrap break-all bg-[var(--px-soft)] p-4 font-mono text-[var(--px-black)] max-h-[300px] overflow-y-auto">
                {JSON.stringify(output, null, 2)}
              </pre>
            </PixelCard>
          )}

          {!output && !paymentSession && (
            <div className="h-full flex items-center justify-center border-2 border-dashed border-[var(--px-outline)] min-h-[200px] bg-[var(--px-soft)] opacity-50">
              <div className="text-center">
                <Stickers.Loading className="mx-auto mb-2" />
                <div className="text-xs font-mono uppercase text-[var(--px-black)]">Waiting for response...</div>
              </div>
            </div>
          )}
        </div>
      </div>

      <PixelCard className="p-6 space-y-6">
        <div className="flex items-center justify-between border-b-2 border-[var(--px-outline)] pb-4">
          <div className="font-bold text-xl uppercase font-pixel text-[var(--px-black)]">Rate this agent</div>
          {ratingStatus && (
            <span className="text-xs font-mono bg-[var(--px-soft)] px-2 py-1 border border-[var(--px-outline)]">
              {ratingStatus}
            </span>
          )}
        </div>

        <div className="flex gap-3 items-start md:items-center flex-col md:flex-row">
          <select className="pixel-select w-32" value={myScore} onChange={e => setMyScore(Number(e.target.value))}>
            {[5, 4, 3, 2, 1].map(s => (
              <option key={s} value={s}>
                {s} ⭐
              </option>
            ))}
          </select>
          <input
            className="pixel-input flex-1"
            placeholder="Optional comment..."
            value={myComment}
            onChange={e => setMyComment(e.target.value)}
          />
          <PixelButton variant="secondary" onClick={submitRating}>
            Submit Rating
          </PixelButton>
        </div>

        <div className="space-y-3">
          <div className="text-xs font-bold uppercase text-neutral-500 dark:text-neutral-400 tracking-widest">
            Recent Reviews
          </div>
          {ratings.map(r => (
            <div
              key={r.id}
              className="border-2 border-[var(--px-outline)] p-3 bg-[var(--px-white)] hover:translate-x-1 transition-transform"
            >
              <div className="flex justify-between items-start mb-2">
                <div className="flex items-center gap-2">
                  <span className="font-black text-[var(--px-black)]">{r.score} ⭐</span>
                  <span className="text-xs text-neutral-500 dark:text-neutral-400 font-mono">{r.callerRef}</span>
                </div>
                <div className="font-mono text-[10px] text-neutral-400">
                  {new Date(r.createdAt).toLocaleDateString()}
                </div>
              </div>
              {r.comment && <div className="text-sm text-[var(--px-black)] leading-snug">{r.comment}</div>}
            </div>
          ))}
          {!ratings.length && (
            <div className="text-xs text-neutral-500 font-mono italic">No ratings yet. Be the first!</div>
          )}
        </div>
      </PixelCard>
    </div>
  );
}
