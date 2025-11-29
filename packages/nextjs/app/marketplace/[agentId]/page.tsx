"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { erc20Abi, parseUnits } from "viem";
import { useAccount, useReadContract, useSwitchChain, useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { PixelBadge, PixelButton, PixelCard, PixelDivider, PixelField } from "~~/components/ui/pixel";
import { getPaymentSession, getPublicAgent, invokeAgent } from "~~/services/api/agents";
import { createRating, listRatings } from "~~/services/api/ratings";
import { Agent, AgentPricing, AgentStats, PaymentRequiredResponse, PaymentSession, Rating } from "~~/types/api";
import { formatPrice } from "~~/utils/payment";

export default function AgentDetailPage() {
  const params = useParams<{ agentId: string }>();
  const agentId = params.agentId;

  const [agent, setAgent] = useState<Agent | null>(null);
  const [pricing, setPricing] = useState<AgentPricing | null>(null);
  const [stats, setStats] = useState<AgentStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | undefined>();
  const [input, setInput] = useState("Explain this smart contract and list risks.");
  const [result, setResult] = useState<string>("");
  const [calling, setCalling] = useState(false);
  const [session, setSession] = useState<PaymentSession | null>(null);
  const [paymentError, setPaymentError] = useState<string | undefined>();
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();
  const [ratingAvg, setRatingAvg] = useState<number | undefined>();
  const [ratingCount, setRatingCount] = useState<number | undefined>();
  const [ratings, setRatings] = useState<Rating[]>([]);
  const [ratingScore, setRatingScore] = useState(5);
  const [ratingComment, setRatingComment] = useState("");

  const { address, chainId } = useAccount();
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync } = useWriteContract();
  const { data: tokenDecimals } = useReadContract({
    address: pricing?.tokenAddress as `0x${string}` | undefined,
    abi: erc20Abi,
    functionName: "decimals",
    query: { enabled: !!pricing?.tokenAddress },
  });

  const waitTx = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: !!txHash } });

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const res = await getPublicAgent(agentId);
        setAgent(res.agent);
        setPricing(res.pricing || null);
        setStats(res.stats || null);
        if (res.rating) {
          setRatingAvg(res.rating.avg || 0);
          setRatingCount(res.rating.count || 0);
        }
        const list = await listRatings(agentId, 10);
        setRatings(list.ratings || []);
      } catch (err: any) {
        setError(err?.message || "Failed to load agent");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [agentId]);

  const handleInvoke = async (sessionId?: string, paymentTxHash?: string) => {
    setCalling(true);
    setPaymentError(undefined);
    setResult("");
    try {
      const res = await invokeAgent({
        agentId,
        payload: { query: input || "hello world" },
        sessionId,
        paymentTxHash,
      });
      if ((res as PaymentRequiredResponse).paymentSession) {
        const payRes = res as PaymentRequiredResponse;
        setSession(payRes.paymentSession);
        return;
      }
      const ok = res as any;
      setSession(null);
      setResult(ok.output?.text || JSON.stringify(ok.output, null, 2));
    } catch (err: any) {
      setPaymentError(err?.message || "Invoke failed");
    } finally {
      setCalling(false);
    }
  };

  const handlePay = async () => {
    if (!session || !pricing) return;
    if (!address) {
      setPaymentError("Connect wallet first");
      return;
    }
    if (chainId && pricing.chainId && chainId !== pricing.chainId) {
      try {
        await switchChainAsync({ chainId: Number(pricing.chainId) });
      } catch {
        setPaymentError(`Please switch network to chain ${pricing.chainId}`);
        return;
      }
    }
    try {
      const decimals = pricing.decimals ?? tokenDecimals ?? 18;
      const amount = parseUnits(pricing.pricePerCall, decimals);
      const hash = await writeContractAsync({
        address: pricing.tokenAddress as `0x${string}`,
        abi: erc20Abi,
        functionName: "transfer",
        args: [session.paymentTargetAddress as `0x${string}`, amount],
      });
      setTxHash(hash);
    } catch (err: any) {
      setPaymentError(err?.message || "Payment failed");
    }
  };

  useEffect(() => {
    const checkPaid = async () => {
      if (!txHash || !session) return;
      if (waitTx.isFetching) return;
      if (waitTx.isSuccess) {
        await handleInvoke(session.id, txHash);
        setSession(null);
        setTxHash(undefined);
        setPaymentError(undefined);
        setResult("");
      }
    };
    checkPaid();
  }, [waitTx.isSuccess, waitTx.isFetching, txHash, session]);

  const priceText = useMemo(() => {
    if (!pricing) return "Free";
    const symbol = pricing.tokenSymbol || "Token";
    return `${pricing.pricePerCall} ${symbol} (decimals ${pricing.decimals ?? 18}) on chain ${pricing.chainId}`;
  }, [pricing]);

  const apiBase =
    typeof window !== "undefined"
      ? `${window.location.origin}`
      : process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3000";
  const invokeCurl = useMemo(() => {
    const body = JSON.stringify(
      {
        agentId,
        payload: { query: "hello world" },
      },
      null,
      2,
    );
    return `curl -X POST ${apiBase}/api/v1/invoke \\\n  -H "Content-Type: application/json" \\\n  -d '${body}'`;
  }, [agentId, apiBase]);

  const submitRating = async () => {
    try {
      await createRating({ agentId, score: ratingScore, comment: ratingComment || undefined });
      const list = await listRatings(agentId, 10);
      setRatings(list.ratings || []);
      const newAvg =
        list.ratings.length > 0 ? list.ratings.reduce((s, r) => s + r.score, 0) / list.ratings.length : ratingScore;
      setRatingAvg(newAvg);
      setRatingCount(list.ratings.length);
      setRatingComment("");
    } catch (e: any) {
      setPaymentError(e?.message || "Rating failed");
    }
  };

  return (
    <div className="section-max px-4 py-10 flex flex-col gap-6">
      {loading && <div className="text-sm">Loading...</div>}
      {error && <div className="text-sm text-red-600">{error}</div>}
      {agent && (
        <>
          <div className="flex flex-col gap-2">
            <PixelBadge>Agent Detail</PixelBadge>
            <h1 className="text-3xl font-bold">{agent.name}</h1>
            <p className="text-neutral-700 max-w-3xl">{agent.description}</p>
            <div className="flex gap-2 items-center text-sm text-neutral-600">
              <PixelBadge>{agent.category || "General"}</PixelBadge>
              <span>Calls: {stats?.totalCalls ?? 0}</span>
              <span>Success: {stats ? Math.round((stats.successRate || 0) * 100) + "%" : "-"}</span>
              <span>
                Rating: {ratingAvg ? ratingAvg.toFixed(2) : "-"} {ratingCount ? `(${ratingCount})` : ""}
              </span>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <PixelCard className="p-4 bg-[#fafafa]">
              <div className="flex items-center justify-between mb-3">
                <div className="font-bold">Pricing</div>
                <PixelBadge>{priceText}</PixelBadge>
              </div>
              <ul className="list-disc pl-5 text-sm text-neutral-700 space-y-2">
                <li>Free calls: {pricing?.freeCalls ?? 0}</li>
                <li>Token: {pricing?.tokenAddress}</li>
                <li>
                  Symbol/decimals: {pricing?.tokenSymbol || "?"} / {pricing?.decimals ?? 18}
                </li>
                <li>Chain: {pricing?.chainId}</li>
              </ul>
              <PixelDivider className="my-4" />
              <div className="text-sm font-semibold mb-2">On-chain identity</div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <PixelBadge>Contract: {agent.identityContract || "-"}</PixelBadge>
                <PixelBadge>TokenId: {agent.identityTokenId || "-"}</PixelBadge>
              </div>
            </PixelCard>

            <PixelCard className="p-4 bg-white">
              <div className="flex items-center justify-between mb-2">
                <div className="font-bold">API access</div>
                <PixelBadge>POST /api/v1/invoke</PixelBadge>
              </div>
              <p className="text-sm text-neutral-600 mb-2">
                Call this agent from your backend. Auth header optional when DISABLE_AUTH=true; otherwise include
                <code className="font-mono"> Authorization: Bearer {"<token>"} </code>.
              </p>
              <div className="bg-base-200 rounded p-3 text-xs font-mono whitespace-pre-wrap break-all">
                {invokeCurl}
              </div>
            </PixelCard>

            <PixelCard className="p-4 bg-white">
              <div className="flex items-center justify-between mb-2">
                <div className="font-bold">Playground</div>
                <PixelBadge>{pricing ? formatPrice(pricing.pricePerCall) : "Free"}</PixelBadge>
              </div>
              <PixelField label="Prompt" required>
                <textarea
                  className="pixel-textarea w-full min-h-[140px]"
                  value={input}
                  onChange={e => setInput(e.target.value)}
                />
              </PixelField>
              <div className="flex gap-3 mt-3">
                <PixelButton disabled={calling} onClick={() => handleInvoke()}>
                  {calling ? "Calling..." : "Call Agent"}
                </PixelButton>
                <PixelButton variant="secondary" onClick={() => setInput("Summarize this contract and list 3 risks.")}>
                  Try sample
                </PixelButton>
              </div>
              {session && (
                <div className="mt-4 border border-black p-3">
                  <div className="font-bold mb-1">Payment required</div>
                  <p className="text-sm mb-2">
                    Pay {session.price} {pricing?.tokenSymbol || "token"} (decimals{" "}
                    {session.decimals ?? pricing?.decimals ?? 18}) to continue. Target: {session.paymentTargetAddress}
                  </p>
                  <PixelButton onClick={handlePay} disabled={waitTx.isFetching}>
                    {waitTx.isFetching ? "Waiting tx..." : "Pay with wallet"}
                  </PixelButton>
                  {txHash && <div className="text-xs mt-2">Tx: {txHash}</div>}
                  {paymentError && <div className="text-xs text-red-600 mt-2">{paymentError}</div>}
                </div>
              )}
              {result && (
                <div className="mt-4 border border-black p-3 bg-[#f5f5f5]">
                  <div className="font-bold mb-2">Result</div>
                  <pre className="whitespace-pre-wrap text-sm">{result}</pre>
                </div>
              )}
              <div className="mt-4 border border-dashed border-neutral-400 p-3">
                <div className="font-bold mb-2">Rate this agent</div>
                <div className="flex items-center gap-2 text-sm">
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={ratingScore}
                    onChange={e => setRatingScore(Number(e.target.value))}
                    className="pixel-input w-20"
                  />
                  <input
                    className="pixel-input flex-1"
                    placeholder="Optional comment"
                    value={ratingComment}
                    onChange={e => setRatingComment(e.target.value)}
                  />
                  <PixelButton onClick={submitRating}>Submit</PixelButton>
                </div>
                <div className="mt-3 space-y-2 text-xs text-neutral-700">
                  {ratings.map(r => (
                    <div key={r.id} className="border border-neutral-200 p-2 rounded">
                      <div className="font-semibold">★ {r.score}</div>
                      {r.comment && <div>{r.comment}</div>}
                      <div className="text-[11px] text-neutral-500">{new Date(r.createdAt).toLocaleString()}</div>
                    </div>
                  ))}
                  {ratings.length === 0 && <div className="text-neutral-500 text-xs">No ratings yet.</div>}
                </div>
              </div>
              {paymentError && !session && <div className="text-xs text-red-600 mt-2">{paymentError}</div>}
            </PixelCard>
          </div>
        </>
      )}
    </div>
  );
}
