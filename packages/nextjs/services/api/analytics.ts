import { AnalyticsOverview } from "~~/types/api";

export async function getAnalytics(range: "7d" | "30d" = "7d", orgId?: string): Promise<AnalyticsOverview> {
  const params = new URLSearchParams({ range });
  if (orgId) params.append("orgId", orgId);
  const res = await fetch(`/api/v1/analytics/overview?${params.toString()}`);
  if (!res.ok) throw new Error("Failed to load analytics");
  return await res.json();
}
