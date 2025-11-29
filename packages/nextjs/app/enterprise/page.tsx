"use client";

import { PixelBadge, PixelButton, PixelCard } from "~~/components/ui/pixel";

export default function EnterprisePage() {
  return (
    <div className="section-max px-4 py-10 flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <PixelBadge>Enterprise Console</PixelBadge>
          <h1 className="text-3xl font-bold">Budgets, policies, audit</h1>
          <p className="text-neutral-700 max-w-2xl">
            Enable/disable agents for teams, set per-agent budgets, export audit logs.
          </p>
        </div>
        <PixelButton>Request enterprise access</PixelButton>
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        <PixelCard className="p-4">
          <div className="font-bold mb-1">Global budget</div>
          <p className="text-sm text-neutral-700">Set monthly budget per org; alert at 80%/90% usage.</p>
        </PixelCard>
        <PixelCard className="p-4">
          <div className="font-bold mb-1">Catalog control</div>
          <p className="text-sm text-neutral-700">Toggle agents ON/OFF for each team; scope by department.</p>
        </PixelCard>
        <PixelCard className="p-4">
          <div className="font-bold mb-1">Audit log</div>
          <p className="text-sm text-neutral-700">Track who enabled agents, changed budgets, or triggered refunds.</p>
        </PixelCard>
      </div>
    </div>
  );
}
