"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { encodeFunctionData, erc20Abi, formatUnits, parseUnits } from "viem";
import {
  useAccount,
  useReadContract,
  useSwitchChain,
  useWaitForTransactionReceipt,
  useWalletClient,
  useWriteContract,
} from "wagmi";
import { FeedbackSubmitModal, ReputationScore } from "~~/components/reputation";
import { PixelBadge, PixelButton, PixelCard, PixelDivider, PixelField } from "~~/components/ui/pixel";
import { getPublicAgent, invokeAgent } from "~~/services/api/agents";
import { createRating, listRatings } from "~~/services/api/ratings";
import { Agent, AgentPricing, AgentStats, PaymentRequiredResponse, PaymentSession, Rating } from "~~/types/api";
import { formatPrice } from "~~/utils/payment";

type Message = { role: "user" | "assistant"; content: string };

const testTokenFaucetAbi = [
  {
    type: "function",
    name: "faucet",
    stateMutability: "nonpayable",
    inputs: [],
    outputs: [],
  },
] as const;

export default function AgentDetailPage() {
  const params = useParams<{ agentId: string }>();
  const agentId = params.agentId;

  const [agent, setAgent] = useState<Agent | null>(null);
  const [pricing, setPricing] = useState<AgentPricing | null>(null);
  const [stats, setStats] = useState<AgentStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | undefined>();
  const [activeTab, setActiveTab] = useState<"info" | "playground">("playground");
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", content: "Hi! Ask me anything about this agent." },
  ]);
  const [input, setInput] = useState("Explain this smart contract and list risks.");
  const [pendingQuery, setPendingQuery] = useState<string | null>(null);
  const [calling, setCalling] = useState(false);
  const [session, setSession] = useState<PaymentSession | null>(null);
  const [paymentError, setPaymentError] = useState<string | undefined>();
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();
  const [faucetTxHash, setFaucetTxHash] = useState<`0x${string}` | undefined>();
  const [faucetLoading, setFaucetLoading] = useState(false);
  const [ratingAvg, setRatingAvg] = useState<number | undefined>();
  const [ratingCount, setRatingCount] = useState<number | undefined>();
  const [ratings, setRatings] = useState<Rating[]>([]);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);

  const { address, chainId } = useAccount();
  const { data: walletClient } = useWalletClient();
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync } = useWriteContract();
  const readChainId = session?.chainId ?? (pricing?.chainId ? Number(pricing.chainId) : undefined);
  const { data: tokenDecimals } = useReadContract({
    address: (session?.tokenAddress || pricing?.tokenAddress) as `0x${string}` | undefined,
    abi: erc20Abi,
    functionName: "decimals",
    chainId: readChainId,
    query: { enabled: !!(session?.tokenAddress || pricing?.tokenAddress) },
  });

  const tokenAddress = (session?.tokenAddress || pricing?.tokenAddress) as `0x${string}` | undefined;
  const accountAddress = address as `0x${string}` | undefined;
  const { data: tokenBalance, refetch: refetchTokenBalance } = useReadContract({
    address: tokenAddress,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: [accountAddress || "0x0000000000000000000000000000000000000000"],
    chainId: readChainId,
    query: { enabled: !!tokenAddress && !!accountAddress },
  });
  const displayDecimals = session?.decimals ?? pricing?.decimals ?? tokenDecimals ?? 18;
  const balanceText =
    typeof tokenBalance === "bigint"
      ? `${formatUnits(tokenBalance, displayDecimals)} ${session?.tokenSymbol || ""}`
      : "-";

  const waitTx = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: !!txHash } });

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, session, calling]);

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

  const appendMessage = useCallback((msg: Message) => setMessages(prev => [...prev, msg]), []);

  const invoke = useCallback(
    async (query: string, opts?: { sessionId?: string; paymentTxHash?: string }) => {
      setCalling(true);
      setPaymentError(undefined);
      try {
        const res = await invokeAgent({
          agentId,
          payload: { query: query || "hello world" },
          sessionId: opts?.sessionId,
          paymentTxHash: opts?.paymentTxHash,
        });
        if ((res as PaymentRequiredResponse).paymentSession) {
          const payRes = res as PaymentRequiredResponse;
          setSession(payRes.paymentSession);
          setPendingQuery(query);
          appendMessage({
            role: "assistant",
            content: "Payment required. Please pay with wallet to continue.",
          });
          return;
        }
        const ok = res as any;
        setSession(null);
        setPendingQuery(null);
        appendMessage({ role: "assistant", content: ok.output?.text || JSON.stringify(ok.output ?? ok, null, 2) });
      } catch (err: any) {
        const msg = err?.message || "Invoke failed";
        setPaymentError(msg);
        appendMessage({ role: "assistant", content: msg });
      } finally {
        setCalling(false);
      }
    },
    [agentId, appendMessage],
  );

  const handleSend = useCallback(async () => {
    const query = (input || "").trim();
    if (!query) return;
    if (calling || session) return;
    appendMessage({ role: "user", content: query });
    setInput("");
    await invoke(query);
  }, [appendMessage, calling, input, invoke, session]);

  const handlePay = async () => {
    if (!session) return;
    if (!address) {
      setPaymentError("Connect wallet first");
      return;
    }
    if (chainId && session.chainId && chainId !== session.chainId) {
      try {
        await switchChainAsync({ chainId: Number(session.chainId) });
      } catch {
        setPaymentError(`Please switch network to chain ${session.chainId}`);
        return;
      }
    }
    try {
      const decimals = session.decimals ?? pricing?.decimals ?? tokenDecimals ?? 18;
      const amount = parseUnits(session.price, decimals);
      const latest = await refetchTokenBalance?.();
      const latestBal = typeof latest?.data === "bigint" ? latest.data : undefined;
      const bal = (latestBal ?? (typeof tokenBalance === "bigint" ? tokenBalance : 0n)) as bigint;
      if (bal < amount) {
        const symbol = session.tokenSymbol || pricing?.tokenSymbol || "token";
        setPaymentError(`Insufficient ${symbol} balance. Get test tokens (faucet) or fund your wallet, then retry.`);
        return;
      }
      try {
        const hash = await writeContractAsync({
          address: session.tokenAddress as `0x${string}`,
          abi: erc20Abi,
          functionName: "transfer",
          args: [session.paymentTargetAddress as `0x${string}`, amount],
        });
        setTxHash(hash);
      } catch (err: any) {
        // Some wallets/RPCs fail during preflight simulation/estimation on custom chains.
        // Fallback: send a raw tx with a safe gas limit.
        if (!walletClient) throw err;
        const data = encodeFunctionData({
          abi: erc20Abi,
          functionName: "transfer",
          args: [session.paymentTargetAddress as `0x${string}`, amount],
        });
        const hash = await walletClient.sendTransaction({
          to: session.tokenAddress as `0x${string}`,
          data,
          gas: 65000n,
        });
        setTxHash(hash as `0x${string}`);
      }
    } catch (err: any) {
      setPaymentError(err?.message || "Payment failed");
    }
  };

  const handleFaucet = async () => {
    if (!session || !tokenAddress) return;
    if (!address) {
      setPaymentError("Connect wallet first");
      return;
    }
    setPaymentError(undefined);
    setFaucetLoading(true);
    try {
      if (chainId && session.chainId && chainId !== session.chainId) {
        await switchChainAsync({ chainId: Number(session.chainId) });
      }
      const hash = await writeContractAsync({
        address: tokenAddress,
        abi: testTokenFaucetAbi,
        functionName: "faucet",
      });
      setFaucetTxHash(hash);
      await refetchTokenBalance?.();
    } catch (err: any) {
      setPaymentError(err?.message || "Faucet failed");
    } finally {
      setFaucetLoading(false);
    }
  };

  useEffect(() => {
    const checkPaid = async () => {
      if (!txHash || !session || !pendingQuery) return;
      if (waitTx.isFetching) return;
      if (waitTx.isSuccess) {
        await invoke(pendingQuery, { sessionId: session.id, paymentTxHash: txHash });
        setTxHash(undefined);
      }
    };
    checkPaid();
  }, [waitTx.isSuccess, waitTx.isFetching, txHash, session, pendingQuery, invoke]);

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

  return (
    <div className="max-w-7xl mx-auto w-full px-6 py-6 flex flex-col flex-1 min-h-0 gap-6 overflow-y-auto">
      {loading && <div className="text-sm font-pixel animate-pulse">Loading agent...</div>}
      {error && (
        <div className="bg-red-50 border-2 border-red-500 text-red-700 p-4 font-bold shadow-[4px_4px_0px_#ef4444]">
          {error}
        </div>
      )}
      {agent && (
        <>
          <div className="flex flex-col gap-3">
            <PixelBadge className="!bg-black !text-white font-pixel text-[10px] w-fit">Agent Marketplace</PixelBadge>
            <h1 className="text-4xl font-bold font-pixel">{agent.name}</h1>
            <p className="text-neutral-700 max-w-3xl text-lg">{agent.description}</p>
            <div className="flex flex-wrap gap-3 items-center text-sm text-neutral-600 mt-2">
              <PixelBadge className="bg-neutral-100">{agent.category || "General"}</PixelBadge>
              <span className="font-mono">📊 {stats?.totalCalls ?? 0} calls</span>
              <span className="font-mono">
                ✅ {stats ? Math.round((stats.successRate || 0) * 100) + "%" : "-"} success
              </span>
              <ReputationScore score={ratingAvg} count={ratingCount} size="md" showCount={true} />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <PixelButton variant={activeTab === "info" ? "primary" : "secondary"} onClick={() => setActiveTab("info")}>
              Agent Info & API
            </PixelButton>
            <PixelButton
              variant={activeTab === "playground" ? "primary" : "secondary"}
              onClick={() => setActiveTab("playground")}
            >
              Playground
            </PixelButton>
          </div>

          {activeTab === "info" ? (
            <div className="grid lg:grid-cols-2 gap-8">
              <PixelCard className="p-4 bg-[#fafafa]">
                <div className="flex items-center justify-between mb-3">
                  <div className="font-bold">Pricing</div>
                  <PixelBadge>{priceText}</PixelBadge>
                </div>
                <ul className="list-disc pl-5 text-sm text-neutral-700 space-y-2">
                  <li>Free calls: {pricing?.freeCalls ?? 0}</li>
                  <li className="break-all">
                    Token:{" "}
                    <span className="font-mono text-xs">
                      {pricing?.tokenAddress
                        ? `${pricing.tokenAddress.slice(0, 10)}...${pricing.tokenAddress.slice(-8)}`
                        : "-"}
                    </span>
                  </li>
                  <li>
                    Symbol/decimals: {pricing?.tokenSymbol || "?"} / {pricing?.decimals ?? 18}
                  </li>
                  <li>Chain: {pricing?.chainId}</li>
                </ul>
                <PixelDivider className="my-4" />
                <div className="text-sm font-semibold mb-2">On-chain identity</div>
                <div className="flex flex-col gap-2 text-xs">
                  <PixelBadge className="truncate">
                    Contract:{" "}
                    {agent.identityContract
                      ? `${agent.identityContract.slice(0, 10)}...${agent.identityContract.slice(-6)}`
                      : "-"}
                  </PixelBadge>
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

              <PixelCard className="p-4 bg-white lg:col-span-2">
                <div className="flex items-center justify-between mb-3">
                  <div className="font-bold">Ratings & Feedback</div>
                  <PixelButton onClick={() => setShowFeedbackModal(true)} className="text-xs">
                    Rate Agent
                  </PixelButton>
                </div>
                <div className="flex items-center gap-3 mb-3">
                  <ReputationScore score={ratingAvg} count={ratingCount} size="lg" showCount={true} />
                </div>
                <div className="space-y-2 text-xs text-neutral-700 max-h-[240px] overflow-y-auto">
                  {ratings.map(r => (
                    <div key={r.id} className="border-2 border-neutral-200 p-2 bg-neutral-50">
                      <div className="flex items-center gap-2">
                        <ReputationScore score={r.score} size="sm" showCount={false} />
                        <span className="text-[10px] text-neutral-500">
                          {new Date(r.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      {r.comment && <div className="mt-1 text-neutral-700">{r.comment}</div>}
                    </div>
                  ))}
                  {ratings.length === 0 && (
                    <div className="text-neutral-500 text-center py-4">No ratings yet. Be the first to rate!</div>
                  )}
                </div>
              </PixelCard>
            </div>
          ) : (
            <PixelCard className="p-4 bg-white flex flex-col flex-1 min-h-0">
              <div className="flex items-center justify-between mb-2">
                <div className="font-bold">Playground</div>
                <PixelBadge>{pricing ? formatPrice(pricing.pricePerCall) : "Free"}</PixelBadge>
              </div>

              <div className="border border-black bg-base-200 rounded p-3 flex-1 min-h-0 overflow-y-auto">
                <div className="space-y-3">
                  {messages.map((m, idx) => (
                    <div key={idx} className={`chat ${m.role === "user" ? "chat-end" : "chat-start"}`}>
                      <div className="chat-bubble whitespace-pre-wrap">{m.content}</div>
                    </div>
                  ))}
                  <div ref={messagesEndRef} />
                </div>
              </div>

              <PixelDivider className="my-4" />

              <div className="flex flex-col md:flex-row gap-3 items-stretch">
                <div className="flex-1 min-w-0">
                  <PixelField label="Message" required>
                    <textarea
                      className="pixel-textarea w-full min-h-[110px]"
                      value={input}
                      onChange={e => setInput(e.target.value)}
                      placeholder="Type your message..."
                    />
                  </PixelField>
                </div>
                <div className="w-full md:w-56 flex flex-col gap-2 md:pt-7">
                  <PixelButton className="w-full" disabled={calling || !!session} onClick={handleSend}>
                    {calling ? "Calling..." : "Send"}
                  </PixelButton>
                  <PixelButton
                    className="w-full"
                    variant="secondary"
                    disabled={calling}
                    onClick={() => setInput("Summarize this contract and list 3 risks.")}
                  >
                    Try sample
                  </PixelButton>
                </div>
              </div>

              {session && (
                <div className="mt-4 border border-black p-3">
                  <div className="font-bold mb-1">Payment required</div>
                  <p className="text-sm mb-2">
                    Pay {session.price} {session.tokenSymbol || pricing?.tokenSymbol || "token"} (decimals{" "}
                    {session.decimals ?? pricing?.decimals ?? 18}) to continue. Target: {session.paymentTargetAddress}
                  </p>
                  <div className="text-xs text-neutral-600 break-all mb-2">
                    Your balance: <span className="font-mono">{balanceText}</span>
                  </div>
                  <PixelButton onClick={handlePay} disabled={waitTx.isFetching}>
                    {waitTx.isFetching ? "Waiting tx..." : "Pay with wallet"}
                  </PixelButton>
                  {(session.tokenSymbol || pricing?.tokenSymbol || "").toLowerCase().startsWith("t") && (
                    <PixelButton
                      variant="secondary"
                      className="mt-2"
                      onClick={handleFaucet}
                      disabled={faucetLoading || waitTx.isFetching}
                    >
                      {faucetLoading ? "Getting test tokens..." : "Get test tokens (faucet)"}
                    </PixelButton>
                  )}
                  {txHash && <div className="text-xs mt-2">Tx: {txHash}</div>}
                  {faucetTxHash && <div className="text-xs mt-2">Faucet Tx: {faucetTxHash}</div>}
                  {paymentError && <div className="text-xs text-red-600 mt-2">{paymentError}</div>}
                </div>
              )}
              {paymentError && !session && <div className="text-xs text-red-600 mt-2">{paymentError}</div>}
            </PixelCard>
          )}

          <FeedbackSubmitModal
            isOpen={showFeedbackModal}
            onClose={() => setShowFeedbackModal(false)}
            agentId={agentId}
            agentName={agent.name}
            onSubmit={async (score, comment) => {
              await createRating({ agentId, score, comment: comment || undefined });
              const list = await listRatings(agentId, 10);
              setRatings(list.ratings || []);
              const newAvg =
                list.ratings.length > 0 ? list.ratings.reduce((s, r) => s + r.score, 0) / list.ratings.length : score;
              setRatingAvg(newAvg);
              setRatingCount(list.ratings.length);
            }}
          />
        </>
      )}
    </div>
  );
}
