import { apiFetch } from "./http";
import { BillingSummary, Payout, UsageRecord } from "~~/types/api";

export const getBillingSummary = (orgId: string) =>
  apiFetch<BillingSummary>("/api/v1/billing/summary", {
    method: "GET",
    query: { orgId },
  });

export const createPayout = (payload: {
  orgId: string;
  tokenAddress: string;
  chainId: number;
  amount: string;
  targetAddress: string;
}) =>
  apiFetch<{ payout: Payout }>("/api/v1/billing/payouts", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const listPayouts = (orgId: string, status?: string) =>
  apiFetch<{ payouts: Payout[] }>("/api/v1/billing/payouts", {
    method: "GET",
    query: { orgId, status },
  });

export const listUsage = (orgId: string) =>
  apiFetch<{ records: UsageRecord[] }>("/api/v1/billing/usage", {
    method: "GET",
    query: { orgId },
  });
