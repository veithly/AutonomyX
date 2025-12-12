"use client";

import { useEffect, useState } from "react";
import { PixelModal } from "~~/components/ui/PixelModal";
import { PixelTable } from "~~/components/ui/PixelTable";
import { Stickers } from "~~/components/ui/Stickers";
import { PixelBadge, PixelButton, PixelCard, PixelField } from "~~/components/ui/pixel";
import { createPayout, getBillingSummary, listPayouts } from "~~/services/api/billing";
import { useAuthStore } from "~~/services/store/authStore";
import { BillingSummary, Payout } from "~~/types/api";

export default function BillingPage() {
  const activeOrg = useAuthStore(state => state.activeOrg);
  const [billing, setBilling] = useState<BillingSummary | null>(null);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | undefined>();
  const [amount, setAmount] = useState("0");
  const [targetAddress, setTargetAddress] = useState("");
  const [tokenAddress, setTokenAddress] = useState("");
  const [chainId, setChainId] = useState(8453);
  const [submitting, setSubmitting] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMessage, setModalMessage] = useState("");

  const load = async () => {
    if (!activeOrg) return;
    try {
      setLoading(true);
      const summary = await getBillingSummary(activeOrg.id);
      setBilling(summary);
      setTokenAddress(summary.balances?.[0]?.tokenAddress || "");
      const po = await listPayouts(activeOrg.id);
      setPayouts(po.payouts || []);
    } catch (err: any) {
      setError(err?.message || "Failed to load billing");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeOrg]);

  const submit = async () => {
    if (!activeOrg) return;
    setSubmitting(true);
    setError(undefined);
    try {
      await createPayout({ orgId: activeOrg.id, amount, targetAddress, tokenAddress, chainId });
      await load();
      setModalMessage("Payout request submitted successfully!");
      setIsModalOpen(true);
    } catch (err: any) {
      setError(err?.message || "Payout failed");
      setModalMessage("Payout failed: " + (err?.message || "Unknown error"));
      setIsModalOpen(true);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between flex-wrap gap-3 animate-rise">
        <div>
          <PixelBadge className="!bg-black !text-white font-pixel text-[10px]">Billing & Payouts</PixelBadge>
          <h1 className="text-3xl font-bold mt-2 font-pixel">Revenue & Withdrawals</h1>
          <p className="text-sm text-neutral-600 font-mono">Track inflows, pending balances, and send funds out.</p>
        </div>
        {billing && (
          <PixelBadge className="tag-muted font-pixel">{billing.metrics.revenueThisMonth} USDC MTD</PixelBadge>
        )}
      </div>
      {loading && <div className="text-sm font-pixel animate-pulse">Loading data...</div>}
      {error && (
        <div className="bg-red-50 border-2 border-red-500 text-red-700 p-4 font-bold flex items-center gap-3 shadow-[4px_4px_0px_#ef4444]">
          <Stickers.Cross />
          {error}
        </div>
      )}

      {billing && (
        <PixelCard className="p-6 grid md:grid-cols-3 gap-6 tile-grid animate-rise shadow-[6px_6px_0px_#000]">
          <div>
            <div className="text-xs uppercase font-pixel mb-2">Available Balance</div>
            <div className="text-3xl font-black font-mono">{billing.balances?.[0]?.availableAmount ?? "0"} USDC</div>
          </div>
          <div className="border-l-2 border-black border-dashed pl-6">
            <div className="text-xs uppercase font-pixel mb-2">Pending</div>
            <div className="text-3xl font-black font-mono">{billing.balances?.[0]?.pendingAmount ?? "0"} USDC</div>
          </div>
          <div className="border-l-2 border-black border-dashed pl-6">
            <div className="text-xs uppercase font-pixel mb-2">This Month</div>
            <div className="text-3xl font-black font-mono">{billing.metrics.revenueThisMonth} USDC</div>
          </div>
        </PixelCard>
      )}

      <div className="grid md:grid-cols-2 gap-8">
        <PixelCard className="p-6 animate-rise border-2 shadow-[6px_6px_0px_#000]">
          <h3 className="font-bold mb-4 font-pixel flex items-center gap-2">
            <Stickers.ArrowRight /> Withdraw Funds
          </h3>
          <div className="flex flex-col gap-4">
            <PixelField label="Amount (USDC)">
              <input className="pixel-input font-mono" value={amount} onChange={e => setAmount(e.target.value)} />
            </PixelField>
            <PixelField label="Target Address">
              <input
                className="pixel-input font-mono text-sm"
                value={targetAddress}
                onChange={e => setTargetAddress(e.target.value)}
                placeholder="0x..."
              />
            </PixelField>
            <div className="grid grid-cols-2 gap-4">
              <PixelField label="Chain ID">
                <input
                  className="pixel-input font-mono"
                  type="number"
                  value={chainId}
                  onChange={e => setChainId(Number(e.target.value))}
                />
              </PixelField>
              <PixelField label="Token">
                <input
                  className="pixel-input font-mono text-sm"
                  value={tokenAddress}
                  onChange={e => setTokenAddress(e.target.value)}
                  placeholder="0x..."
                />
              </PixelField>
            </div>
            <div className="mt-4">
              <PixelButton onClick={submit} disabled={submitting} className="w-full font-pixel text-sm">
                {submitting ? "Processing..." : "Request Payout"}
              </PixelButton>
            </div>
          </div>
        </PixelCard>

        <div className="flex flex-col gap-4 animate-rise delay-100">
          <h3 className="font-bold font-pixel flex items-center gap-2">
            <Stickers.Star /> Payout History
          </h3>
          <PixelTable
            data={payouts}
            emptyMessage="No payout history found."
            columns={[
              { header: "Amount", accessor: p => <span className="font-bold">{p.amount} USDC</span> },
              { header: "Status", accessor: p => <PixelBadge className="text-[10px]">{p.status}</PixelBadge> },
              {
                header: "Date",
                accessor: p => (
                  <span className="text-xs text-neutral-500">{new Date(p.createdAt).toLocaleDateString()}</span>
                ),
              },
              {
                header: "Tx",
                accessor: p =>
                  p.txHash ? (
                    <a href="#" className="underline text-xs">
                      View
                    </a>
                  ) : (
                    "-"
                  ),
              },
            ]}
          />
        </div>
      </div>

      <PixelModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Notification">
        <p>{modalMessage}</p>
      </PixelModal>
    </div>
  );
}
