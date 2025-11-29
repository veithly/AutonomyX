import { connectorsForWallets } from "@rainbow-me/rainbowkit";
import {
  coinbaseWallet,
  ledgerWallet,
  metaMaskWallet,
  rainbowWallet,
  safeWallet,
  walletConnectWallet,
} from "@rainbow-me/rainbowkit/wallets";
import scaffoldConfig from "~~/scaffold.config";

const enableWalletConnect = Boolean(scaffoldConfig.walletConnectProjectId);

const wallets = [
  metaMaskWallet,
  ...(enableWalletConnect ? [walletConnectWallet] : []),
  ledgerWallet,
  coinbaseWallet,
  rainbowWallet,
  safeWallet,
];

/**
 * wagmi connectors for the wagmi context
 */
export const wagmiConnectors = () => {
  // Only create connectors on client-side to avoid SSR issues
  // TODO: update when https://github.com/rainbow-me/rainbowkit/issues/2476 is resolved
  if (typeof window === "undefined") {
    return [];
  }

  return connectorsForWallets(
    [
      {
        groupName: "Supported Wallets",
        wallets,
      },
    ],

    {
      appName: "AutonomyX",
      // RainbowKit requires a projectId; use a safe fallback to avoid runtime errors when WC is disabled.
      projectId: scaffoldConfig.walletConnectProjectId || "demo-wc-project-id",
    },
  );
};
