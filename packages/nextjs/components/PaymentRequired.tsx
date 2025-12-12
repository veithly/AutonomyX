import { useState } from "react";
import { encodeFunctionData, erc20Abi, formatUnits, parseUnits } from "viem";
import { useAccount, useReadContract, useSwitchChain, useWalletClient } from "wagmi";

type PaymentSession = {
  id: string;
  chainId: number;
  tokenAddress: string;
  price: string;
  decimals?: number;
  paymentTargetAddress: string;
  tokenSymbol?: string;
};

const testTokenFaucetAbi = [
  {
    type: "function",
    name: "faucet",
    stateMutability: "nonpayable",
    inputs: [],
    outputs: [],
  },
] as const;

export function PaymentRequired({ session, onPaid }: { session: PaymentSession; onPaid?: (tx: string) => void }) {
  const { data: walletClient } = useWalletClient();
  const { switchChainAsync } = useSwitchChain();
  const { address } = useAccount();
  const [txHash, setTxHash] = useState<string>();
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [faucetLoading, setFaucetLoading] = useState(false);
  const [faucetTxHash, setFaucetTxHash] = useState<string>();

  const decimals = session.decimals ?? 18;
  const { data: balance, refetch: refetchBalance } = useReadContract({
    address: session.tokenAddress as `0x${string}`,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: [(address || "0x0000000000000000000000000000000000000000") as `0x${string}`],
    chainId: session.chainId,
    query: { enabled: !!address && !!session.tokenAddress },
  });

  const pay = async () => {
    if (!walletClient) return setError("Wallet not connected");
    setError(undefined);
    setLoading(true);
    try {
      if (walletClient.chain.id !== session.chainId) {
        await switchChainAsync?.({ chainId: session.chainId });
      }
      const amount = parseUnits(session.price, decimals);
      const latest = await refetchBalance?.();
      const latestBal = typeof latest?.data === "bigint" ? latest.data : undefined;
      const bal = (latestBal ?? (typeof balance === "bigint" ? balance : 0n)) as bigint;
      if (bal < amount) {
        const sym = session.tokenSymbol ? ` ${session.tokenSymbol}` : "";
        setError(`Insufficient balance.${sym} Please fund your wallet (or use faucet if available) and retry.`);
        return;
      }
      let hash: `0x${string}`;
      try {
        hash = await walletClient.writeContract({
          abi: erc20Abi,
          address: session.tokenAddress as `0x${string}`,
          functionName: "transfer",
          args: [session.paymentTargetAddress as `0x${string}`, amount],
        });
      } catch {
        // Fallback for wallets/RPCs that fail during simulation/estimation
        const data = encodeFunctionData({
          abi: erc20Abi,
          functionName: "transfer",
          args: [session.paymentTargetAddress as `0x${string}`, amount],
        });
        hash = await walletClient.sendTransaction({
          to: session.tokenAddress as `0x${string}`,
          data,
          gas: 65000n,
        });
      }
      setTxHash(hash);
      onPaid?.(hash);
    } catch (e: any) {
      setError(e?.shortMessage ?? e?.message ?? "Payment failed");
    } finally {
      setLoading(false);
    }
  };

  const faucet = async () => {
    if (!walletClient) return setError("Wallet not connected");
    setError(undefined);
    setFaucetLoading(true);
    try {
      if (walletClient.chain.id !== session.chainId) {
        await switchChainAsync?.({ chainId: session.chainId });
      }
      const hash = await walletClient.writeContract({
        abi: testTokenFaucetAbi,
        address: session.tokenAddress as `0x${string}`,
        functionName: "faucet",
        args: [],
      });
      setFaucetTxHash(hash);
      await refetchBalance?.();
    } catch (e: any) {
      setError(e?.shortMessage ?? e?.message ?? "Faucet failed");
    } finally {
      setFaucetLoading(false);
    }
  };

  const balanceText = typeof balance === "bigint" ? formatUnits(balance, decimals) : undefined;

  return (
    <div className="border border-gray-400 p-4 rounded-md space-y-2">
      <div className="font-semibold">Payment Required</div>
      <div className="text-sm text-gray-600">
        Amount: {session.price} {session.tokenSymbol ? session.tokenSymbol : ""}{" "}
        <span className="text-[11px] text-gray-500">(decimals {session.decimals ?? 18})</span>
      </div>
      <div className="text-sm text-gray-600">
        Balance:{" "}
        <span className="font-mono text-[13px]">
          {balanceText ?? "-"} {session.tokenSymbol ? session.tokenSymbol : ""}
        </span>
      </div>
      <div className="text-sm text-gray-600">Token: {session.tokenAddress}</div>
      <div className="text-sm text-gray-600">Recipient: {session.paymentTargetAddress}</div>
      <button className="btn btn-primary btn-sm" disabled={loading} onClick={pay}>
        {loading ? "Paying..." : "Pay with wallet"}
      </button>
      {txHash && <div className="text-xs text-green-700 break-all">Tx: {txHash}</div>}
      {(session.tokenSymbol || "").toLowerCase().startsWith("t") && (
        <button className="btn btn-secondary btn-sm" disabled={faucetLoading} onClick={faucet}>
          {faucetLoading ? "Getting test tokens..." : "Get test tokens (faucet)"}
        </button>
      )}
      {faucetTxHash && <div className="text-xs text-green-700 break-all">Faucet Tx: {faucetTxHash}</div>}
      {error && <div className="text-xs text-red-600 break-all">Error: {error}</div>}
    </div>
  );
}
