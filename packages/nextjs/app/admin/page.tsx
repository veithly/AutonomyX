"use client";

import { PixelBadge, PixelButton, PixelCard } from "~~/components/ui/pixel";

export default function AdminPage() {
  return (
    <div className="section-max px-4 py-10 flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <PixelBadge>Admin Console</PixelBadge>
          <h1 className="text-3xl font-bold">Review, risk, disputes</h1>
          <p className="text-neutral-700 max-w-2xl">Approve agents, monitor anomalies, process disputes and refunds.</p>
        </div>
        <PixelButton variant="secondary">Go to risk monitor</PixelButton>
      </div>
      <div className="grid md:grid-cols-3 gap-4">
        <PixelCard className="p-4">
          <div className="font-bold">Agent review queue</div>
          <p className="text-sm text-neutral-700">
            Approve/Reject with quick view of endpoint, pricing, recent test logs.
          </p>
        </PixelCard>
        <PixelCard className="p-4">
          <div className="font-bold">Anomaly detection</div>
          <p className="text-sm text-neutral-700">Flags: spike in revenue, repeated failures, suspicious callers.</p>
        </PixelCard>
        <PixelCard className="p-4">
          <div className="font-bold">Disputes & refunds</div>
          <p className="text-sm text-neutral-700">Resolve disputes, partial/full refund, record decisions on-chain.</p>
        </PixelCard>
      </div>
    </div>
  );
}
