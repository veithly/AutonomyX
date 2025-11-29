import { useState } from "react";
import { erc20Abi, parseUnits } from "viem";
import { useSwitchChain, useWalletClient } from "wagmi";

type PaymentSession = {
  id: string;
  chainId: number;
  tokenAddress: string;
  price: string;
  decimals?: number;
  paymentTargetAddress: string;
  tokenSymbol?: string;
};

export function PaymentRequired({ session, onPaid }: { session: PaymentSession; onPaid?: (tx: string) => void }) {
  const { data: walletClient } = useWalletClient();
  const { switchChainAsync } = useSwitchChain();
  const [txHash, setTxHash] = useState<string>();
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);

  const pay = async () => {
    if (!walletClient) return setError("Wallet not connected");
    setError(undefined);
    setLoading(true);
    try {
      if (walletClient.chain.id !== session.chainId) {
        await switchChainAsync?.({ chainId: session.chainId });
      }
      const hash = await walletClient.writeContract({
        abi: erc20Abi,
        address: session.tokenAddress as `0x${string}`,
        functionName: "transfer",
        args: [session.paymentTargetAddress as `0x${string}`, parseUnits(session.price, session.decimals ?? 18)],
      });
      setTxHash(hash);
      onPaid?.(hash);
      try {
        await walletClient.waitForTransactionReceipt({ hash });
      } catch {
        /* ignore */
      }
    } catch (e: any) {
      setError(e?.shortMessage ?? e?.message ?? "Payment failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="border border-gray-400 p-4 rounded-md space-y-2">
      <div className="font-semibold">Payment Required</div>
      <div className="text-sm text-gray-600">
        Amount: {session.price} {session.tokenSymbol ? session.tokenSymbol : ""}{" "}
        <span className="text-[11px] text-gray-500">(decimals {session.decimals ?? 18})</span>
      </div>
      <div className="text-sm text-gray-600">Token: {session.tokenAddress}</div>
      <div className="text-sm text-gray-600">Recipient: {session.paymentTargetAddress}</div>
      <button className="btn btn-primary btn-sm" disabled={loading} onClick={pay}>
        {loading ? "Paying..." : "Pay with wallet"}
      </button>
      {txHash && <div className="text-xs text-green-700 break-all">Tx: {txHash}</div>}
      {error && <div className="text-xs text-red-600 break-all">Error: {error}</div>}
    </div>
  );
}
