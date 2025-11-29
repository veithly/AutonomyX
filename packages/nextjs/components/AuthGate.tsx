"use client";

import { useEffect, useRef } from "react";
import { useAccount } from "wagmi";
import { useAuth } from "~~/hooks/useAuth";
import { useAuthStore } from "~~/services/store/authStore";

/**
 * Global listener that auto-triggers wallet login + signature once a wallet connects.
 * Prevents duplicate prompts by tracking the last address attempted.
 */
export const AuthGate = () => {
  const { address, isConnected } = useAccount();
  const { loginWallet, loading } = useAuth();
  const user = useAuthStore(state => state.user);
  const attempted = useRef<string | null>(null);

  useEffect(() => {
    const alreadyAuthed = user?.walletAddress && address && user.walletAddress.toLowerCase() === address.toLowerCase();
    if (!isConnected || !address || loading || alreadyAuthed) return;
    if (attempted.current === address) return;
    attempted.current = address;
    loginWallet().catch(() => {
      // allow retry on next connect if user dismissed signature or failed
      attempted.current = null;
    });
  }, [isConnected, address, loading, loginWallet, user?.walletAddress]);

  return null;
};
