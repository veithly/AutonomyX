"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { PaymentRequired } from "~~/components/PaymentRequired";

type PaymentSession = {
  id: string;
  tokenAddress: string;
  price: string;
  paymentTargetAddress: string;
  chainId: number;
  decimals?: number;
  tokenSymbol?: string;
};

type Message = { role: "user" | "assistant"; content: string };

export default function AgentChatPage() {
  const params = useParams<{ id: string }>();
  const agentId = params?.id;

  const [agentName, setAgentName] = useState<string>("");
  const [tokenInfo, setTokenInfo] = useState<{ symbol?: string; decimals?: number } | null>(null);
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", content: "Hi! Ask me anything about your code or contracts." },
  ]);
  const [input, setInput] = useState("");
  const [status, setStatus] = useState<string>();
  const [paymentSession, setPaymentSession] = useState<PaymentSession | null>(null);
  const [lastTx, setLastTx] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      if (!agentId) return;
      const res = await fetch(`/api/v1/public/agents/${agentId}`);
      if (res.ok) {
        const json = await res.json();
        setAgentName(json.agent?.name ?? agentId);
        setTokenInfo({ symbol: json.pricing?.tokenSymbol, decimals: json.pricing?.decimals });
      }
    };
    load();
  }, [agentId]);

  const appendMessage = (msg: Message) => setMessages(prev => [...prev, msg]);

  const invoke = async (opts?: { sessionId?: string; paymentTxHash?: string }) => {
    if (!input && !opts?.sessionId) return;
    setStatus("Invoking...");
    try {
      const payload = { query: input && input.length >= 3 ? input : "hello world" };
      const res = await fetch("/api/v1/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agentId,
          payload,
          sessionId: opts?.sessionId,
          paymentTxHash: opts?.paymentTxHash,
          callerContext: { type: "USER", id: "web-user" },
        }),
      });
      const json = await res.json();
      if (res.status === 402) {
        setPaymentSession(json.paymentSession as PaymentSession);
        setStatus("Payment required");
        return;
      }
      if (!res.ok) throw new Error(json?.error?.message || res.statusText);
      const answer = json?.output?.text || JSON.stringify(json?.output || json);
      appendMessage({ role: "user", content: input });
      appendMessage({ role: "assistant", content: answer });
      setInput("");
      setPaymentSession(null);
      setStatus("Success");
    } catch (e: any) {
      setStatus(e.message || "Invoke failed");
    }
  };

  const handlePaid = async (tx: string) => {
    setLastTx(tx);
    if (paymentSession) {
      await invoke({ sessionId: paymentSession.id, paymentTxHash: tx });
    }
  };

  return (
    <div className="section-max px-4 py-8 space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Chat with {agentName || agentId}</h1>
        <div className="text-sm text-neutral-600">
          {tokenInfo?.symbol ? `Billing token: ${tokenInfo.symbol}` : null}
        </div>
        {lastTx && <div className="text-xs text-green-700 break-all">Paid Tx: {lastTx}</div>}
        {status && <div className="text-sm text-neutral-600">Status: {status}</div>}
      </div>

      <div className="border rounded-md p-3 h-[60vh] overflow-y-auto bg-base-200">
        <div className="space-y-3">
          {messages.map((m, idx) => (
            <div key={idx} className={`chat ${m.role === "user" ? "chat-end" : "chat-start"}`}>
              <div className="chat-bubble whitespace-pre-wrap">{m.content}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex gap-2 items-start">
        <textarea
          className="textarea textarea-bordered w-full"
          rows={3}
          placeholder="Type your message..."
          value={input}
          onChange={e => setInput(e.target.value)}
        />
        <button className="btn btn-primary" onClick={() => invoke()}>
          Send
        </button>
      </div>

      {paymentSession && (
        <div className="border rounded-md p-3">
          <PaymentRequired session={paymentSession} onPaid={handlePaid} />
        </div>
      )}
    </div>
  );
}
