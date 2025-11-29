import { useAuthStore } from "../store/authStore";
import { wagmiConfig } from "../web3/wagmiConfig";
import { getAccount, signMessage } from "wagmi/actions";

export type ApiOptions = RequestInit & {
  auth?: boolean;
  query?: Record<string, string | number | boolean | undefined | null>;
};

// Default to same-origin (/api). Override via NEXT_PUBLIC_API_BASE_URL if hosted elsewhere.
const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "";

const buildQuery = (query?: ApiOptions["query"]) => {
  if (!query) return "";
  const search = new URLSearchParams();
  Object.entries(query).forEach(([k, v]) => {
    if (v === undefined || v === null) return;
    search.append(k, String(v));
  });
  const qs = search.toString();
  return qs ? `?${qs}` : "";
};

async function tryRefresh() {
  const refreshToken = useAuthStore.getState().refreshToken;
  if (!refreshToken) return false;
  try {
    const res = await fetch(`${API_BASE}/api/v1/auth/refresh`, {
      method: "POST",
      headers: { Authorization: `Bearer ${refreshToken}` },
      credentials: "include",
    });
    if (!res.ok) return false;
    const data = await res.json();
    if (data?.token?.accessToken) {
      useAuthStore.getState().setSession({
        user: useAuthStore.getState().user as any,
        accessToken: data.token.accessToken,
        refreshToken: data.token.refreshToken || refreshToken,
        orgs: useAuthStore.getState().orgs,
        memberships: useAuthStore.getState().memberships,
        activeOrg: useAuthStore.getState().activeOrg,
      });
      return true;
    }
  } catch {
    // ignore
  }
  return false;
}

async function tryWalletReauth() {
  // Only attempt wallet-based reauth in the browser when a wallet is connected
  if (typeof window === "undefined") return false;

  const account = getAccount(wagmiConfig);
  if (!account.isConnected || !account.address) return false;

  try {
    const challengeRes = await fetch(`${API_BASE}/api/v1/auth/wallet-challenge`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ walletAddress: account.address }),
      credentials: "include",
    });
    if (!challengeRes.ok) return false;
    const challenge = await challengeRes.json();

    const signature = await signMessage(wagmiConfig, { message: challenge.message });

    const verifyRes = await fetch(`${API_BASE}/api/v1/auth/wallet-verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ walletAddress: account.address, nonce: challenge.nonce, signature }),
      credentials: "include",
    });
    if (!verifyRes.ok) return false;
    const verifyData = await verifyRes.json();
    const accessToken = verifyData?.token?.accessToken as string | undefined;
    const refreshToken =
      (verifyData?.token?.refreshToken as string | undefined) || useAuthStore.getState().refreshToken;
    if (!accessToken) return false;

    // Fetch full profile to hydrate orgs/memberships; fall back to minimal user info if it fails
    let profile: any = undefined;
    try {
      const meRes = await fetch(`${API_BASE}/api/v1/auth/me`, {
        method: "GET",
        headers: { Authorization: `Bearer ${accessToken}` },
        credentials: "include",
      });
      if (meRes.ok) profile = await meRes.json();
    } catch {
      // ignore profile hydration errors; we'll still set session with minimal info
    }

    useAuthStore.getState().setSession({
      user: {
        ...(profile?.user || verifyData?.user),
        walletAddress: (profile?.user || verifyData?.user)?.walletAddress ?? account.address,
      },
      accessToken,
      refreshToken,
      orgs: profile?.orgs || [],
      memberships: profile?.memberships || [],
      activeOrg: profile?.activeOrg,
    });

    return true;
  } catch (err) {
    console.error("wallet reauth failed", err);
    return false;
  }
}

export async function apiFetch<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const { auth = true, query, headers, ...rest } = options;
  const token = auth ? useAuthStore.getState().accessToken : undefined;

  const doFetch = async (withToken?: string) => {
    const res = await fetch(`${API_BASE}${path}${buildQuery(query)}`, {
      ...rest,
      headers: {
        "Content-Type": "application/json",
        ...(withToken ? { Authorization: `Bearer ${withToken}` } : {}),
        ...(headers as Record<string, string>),
      },
      cache: "no-store",
      credentials: "include",
    });
    const text = await res.text();
    let data: any = undefined;
    try {
      data = text ? JSON.parse(text) : undefined;
    } catch {
      data = text as any;
    }
    return { res, data };
  };

  const first = await doFetch(token);
  if (first.res.ok) return first.data as T;

  // try refresh on 401 once; if that fails, fall back to wallet signature reauth
  if (first.res.status === 401) {
    const refreshed = await tryRefresh();
    const reauthed = refreshed ? false : await tryWalletReauth();

    if (refreshed || reauthed) {
      const retry = await doFetch(useAuthStore.getState().accessToken);
      if (retry.res.ok) return retry.data as T;
      const message = retry.data?.error?.message || retry.res.statusText;
      throw new Error(message);
    }
  }

  const message = first.data?.error?.message || first.res.statusText;
  throw new Error(message);
}

export { API_BASE };
