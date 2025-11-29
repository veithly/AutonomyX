import { useState } from "react";

// Hook for frontend to handle invoke -> 402 -> pay -> retry
export function useInvokeWithPayment() {
  const [session, setSession] = useState<any | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);

  async function invokeOnce(body: any, retry = false) {
    const res = await fetch("/api/v1/invoke", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.status === 402) {
      const data = await res.json();
      setSession(data.paymentSession);
      return { status: 402, data };
    }
    const data = await res.json();
    if (retry) setSession(null);
    return { status: res.status, data };
  }

  async function payAndRetry(payFn: (session: any) => Promise<string>, baseBody: any) {
    if (!session) throw new Error("No pending payment session");
    const hash = await payFn(session);
    setTxHash(hash);
    return invokeOnce({ ...baseBody, sessionId: session.id, paymentTxHash: hash }, true);
  }

  return { session, txHash, invokeOnce, payAndRetry };
}
