import { apiFetch } from "./http";
import { Membership, Organization, User } from "~~/types/api";

export const loginWithEmail = (email: string, password: string) =>
  apiFetch<{ user: User; token: { accessToken: string; refreshToken?: string; expiresIn?: number } }>(
    "/api/v1/auth/login",
    {
      method: "POST",
      body: JSON.stringify({ email, password }),
      auth: false,
    },
  );

export const walletChallenge = (walletAddress: string) =>
  apiFetch<{ walletAddress: string; message: string; nonce: string }>("/api/v1/auth/wallet-challenge", {
    method: "POST",
    body: JSON.stringify({ walletAddress }),
    auth: false,
  });

export const walletVerify = (walletAddress: string, nonce: string, signature: string) =>
  apiFetch<{ user: User; token: { accessToken: string; refreshToken?: string; expiresIn?: number } }>(
    "/api/v1/auth/wallet-verify",
    {
      method: "POST",
      body: JSON.stringify({ walletAddress, nonce, signature }),
      auth: false,
    },
  );

export const fetchMe = (orgId?: string) =>
  apiFetch<{ user: User; memberships: Membership[]; activeOrg?: Organization; orgs?: Organization[] }>(
    "/api/v1/auth/me",
    {
      method: "GET",
      query: orgId ? { orgId } : undefined,
    },
  );
