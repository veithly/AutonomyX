import { apiFetch } from "./http";
import { Rating } from "~~/types/api";

export const createRating = (payload: { agentId: string; invocationId?: string; score: number; comment?: string }) =>
  apiFetch<{ rating: Rating }>("/api/v1/ratings", { method: "POST", body: JSON.stringify(payload) });

export const listRatings = (agentId: string, limit = 50) =>
  apiFetch<{ ratings: Rating[] }>("/api/v1/ratings", { method: "GET", query: { agentId, limit } });
