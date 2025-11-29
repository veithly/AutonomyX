"use client";

import { useCallback, useEffect, useState } from "react";
import { useAccount, useSignMessage } from "wagmi";
import { fetchMe, loginWithEmail, walletChallenge, walletVerify } from "~~/services/api/auth";
import { useAuthStore } from "~~/services/store/authStore";

export const useAuth = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const { address } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const setSession = useAuthStore(state => state.setSession);
  const clear = useAuthStore(state => state.clear);
  const user = useAuthStore(state => state.user);
  const activeOrg = useAuthStore(state => state.activeOrg);
  const accessToken = useAuthStore(state => state.accessToken);
  const refreshToken = useAuthStore(state => state.refreshToken);

  const login = useCallback(
    async (email: string, password: string) => {
      setLoading(true);
      setError(undefined);
      try {
        const res = await loginWithEmail(email, password);
        // prime session so subsequent requests include bearer immediately
        setSession({
          user: { ...res.user, walletAddress: res.user.walletAddress ?? address },
          accessToken: res.token.accessToken,
          refreshToken: res.token.refreshToken,
          orgs: [],
          memberships: [],
        });
        const profile = await fetchMe();
        setSession({
          user: { ...profile.user, walletAddress: profile.user.walletAddress ?? address },
          accessToken: res.token.accessToken,
          refreshToken: res.token.refreshToken,
          orgs: profile.orgs || [],
          memberships: profile.memberships || [],
          activeOrg: profile.activeOrg,
        });
      } catch (err: any) {
        setError(err?.message || "Login failed");
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [setSession],
  );

  const loginWallet = useCallback(async () => {
    if (!address) throw new Error("Connect your wallet first");
    setLoading(true);
    setError(undefined);
    try {
      const challenge = await walletChallenge(address);
      const signature = await signMessageAsync({ message: challenge.message });
      const res = await walletVerify(address, challenge.nonce, signature);
      // Set token immediately to avoid a 401 on the profile fetch
      setSession({
        user: { ...res.user, walletAddress: res.user.walletAddress ?? address },
        accessToken: res.token.accessToken,
        refreshToken: res.token.refreshToken,
        orgs: [],
        memberships: [],
      });
      const profile = await fetchMe();
      setSession({
        user: { ...profile.user, walletAddress: profile.user.walletAddress ?? address },
        accessToken: res.token.accessToken,
        refreshToken: res.token.refreshToken,
        orgs: profile.orgs || [],
        memberships: profile.memberships || [],
        activeOrg: profile.activeOrg,
      });
    } catch (err: any) {
      setError(err?.message || "Wallet login failed");
      clear(); // avoid leaving store half-populated
      throw err;
    } finally {
      setLoading(false);
    }
  }, [address, setSession, signMessageAsync, clear]);

  // auto-trigger wallet login when user connects wallet from header (RainbowKit)
  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      if (!address || user || loading) return;
      try {
        await loginWallet();
      } catch (err) {
        if (!cancelled) {
          setError((err as any)?.message || "Wallet login failed");
        }
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [address, user, loading, loginWallet]);

  // If user is present but activeOrg is missing (e.g., profile fetch failed earlier), hydrate profile once.
  useEffect(() => {
    if (!user || activeOrg || loading || !accessToken) return;
    let cancelled = false;
    const hydrate = async () => {
      try {
        const profile = await fetchMe();
        if (cancelled) return;
        setSession({
          user: { ...profile.user, walletAddress: profile.user.walletAddress ?? address },
          accessToken,
          refreshToken,
          orgs: profile.orgs || [],
          memberships: profile.memberships || [],
          activeOrg: profile.activeOrg || profile.orgs?.[0],
        });
      } catch (err) {
        console.error("hydrate missing org failed", err);
      }
    };
    hydrate();
    return () => {
      cancelled = true;
    };
  }, [user, activeOrg, loading, accessToken, refreshToken, address, setSession]);

  // Bootstrap session when token exists but store is empty (e.g., returning user refresh)
  useEffect(() => {
    if (!accessToken || loading || user) return;
    let cancelled = false;
    const hydrate = async () => {
      try {
        const profile = await fetchMe();
        if (cancelled) return;
        setSession({
          user: { ...profile.user, walletAddress: profile.user.walletAddress ?? address },
          accessToken,
          refreshToken,
          orgs: profile.orgs || [],
          memberships: profile.memberships || [],
          activeOrg: profile.activeOrg || activeOrg || profile.orgs?.[0],
        });
      } catch (err) {
        console.error("bootstrap profile failed", err);
      }
    };
    hydrate();
    return () => {
      cancelled = true;
    };
  }, [accessToken, refreshToken, user, loading, address, activeOrg, setSession]);

  const logout = useCallback(() => {
    clear();
  }, [clear]);

  const refreshProfile = useCallback(async () => {
    setLoading(true);
    try {
      const profile = await fetchMe();
      setSession({
        user: useAuthStore.getState().user!,
        accessToken: useAuthStore.getState().accessToken!,
        refreshToken: useAuthStore.getState().refreshToken,
        orgs: profile.orgs || [],
        memberships: profile.memberships || [],
        activeOrg: profile.activeOrg,
      });
    } finally {
      setLoading(false);
    }
  }, [setSession]);

  return { login, loginWallet, logout, loading, error, refreshProfile };
};
