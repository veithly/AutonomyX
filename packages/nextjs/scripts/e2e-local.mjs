/**
 * End-to-end wallet + API + contract smoke for local Hardhat net (two accounts).
 * Run:  cd packages/nextjs && node scripts/e2e-local.mjs
 *
 * Requires:
 *  - Next.js dev server running (default http://localhost:3002)
 *  - Chain RPC reachable per .env (e.g., monad testnet 10143)
 *  - .env wired to registries (IDENTITY/RECEIPT/REPUTATION/VALIDATION/Vault)
 */
import { privateKeyToAccount } from "viem/accounts";

const BASE_URL = (process.env.BASE_URL || "http://localhost:3002").trim().replace(/\/+$/, "");
const API = `${BASE_URL}/api/v1`;
const CHAIN_ID = Number(process.env.CHAIN_ID || 1315); // Story Aeneid Testnet
const TEST_TOKEN = process.env.TEST_TOKEN_ADDRESS || "0x9B1C162Da3c6Cf58bdaa6d9a6d6ff169c327692f"; // TestUSDC on Story

const pkA = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80"; // hardhat account #0
const pkB = "0x59c6995e998f97a5a0044966f094538a96ea29c001b0b017f2b5f8b2d8e9e9db"; // hardhat account #1

async function request(method, path, body, token) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      "content-type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`${method} ${path} failed: ${res.status} ${JSON.stringify(data)}`);
  }
  return data;
}

async function walletLogin(pk) {
  const account = privateKeyToAccount(pk);
  const challenge = await request("POST", "/auth/wallet-challenge", { walletAddress: account.address });
  const signature = await account.signMessage({ message: challenge.message });
  const verify = await request("POST", "/auth/wallet-verify", {
    walletAddress: account.address,
    nonce: challenge.nonce,
    signature,
  });
  const profile = await request("GET", "/auth/me", undefined, verify.token.accessToken);
  return {
    token: verify.token.accessToken,
    refreshToken: verify.token.refreshToken,
    userId: verify.user.id,
    walletAddress: account.address,
    orgId: profile.activeOrg?.id,
  };
}

async function createAgent(session) {
  const body = {
    orgId: session.orgId,
    name: "E2E Echo Agent",
    description: "local echo agent used in scripted test",
    category: "Tools",
    endpointType: "HTTP",
    endpointUrl: `${BASE_URL}/api/mock`,
    endpointAuthType: "NONE",
    pricing: {
      chainId: CHAIN_ID,
      tokenAddress: TEST_TOKEN,
      tokenSymbol: "tUSDC",
      decimals: 6,
      pricePerCall: "0.05",
      freeCalls: 1, // allow one free call to avoid payment dependency
    },
    publishToMarketplace: false,
  };
  const res = await request("POST", "/agents", body, session.token);
  return res.agent.id;
}

async function invokeAgent(agentId, session, opts = {}) {
  const res = await fetch(`${API}/invoke`, {
    method: "POST",
    headers: { "content-type": "application/json", Authorization: `Bearer ${session.token}` },
    body: JSON.stringify({
      agentId,
      payload: { message: "ping" },
      sessionId: opts.sessionId,
      paymentTxHash: opts.paymentTxHash,
      callerContext: { type: "USER", id: session.walletAddress },
    }),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function main() {
  console.log(`Using API base ${API}`);
  const sessionA = await walletLogin(pkA);
  const sessionB = await walletLogin(pkB);
  console.log(`Logged in A ${sessionA.walletAddress} org=${sessionA.orgId}`);
  console.log(`Logged in B ${sessionB.walletAddress} org=${sessionB.orgId}`);

  const agentId = await createAgent(sessionA);
  console.log(`Created agent ${agentId}`);

  // First call should require payment (freeCalls=0)
  const first = await invokeAgent(agentId, sessionB, {});
  if (first.status === 402) {
    const paymentSessionId = first.data?.paymentSession?.id;
    console.log(`Payment session issued: ${paymentSessionId}`);
    const fakeTx = "0x" + "a".repeat(64);
    const paid = await invokeAgent(agentId, sessionB, { sessionId: paymentSessionId, paymentTxHash: fakeTx });
    if (paid.status !== 200) {
      throw new Error(`Paid invocation failed ${paid.status} ${JSON.stringify(paid.data)}`);
    }
    console.log(`Invocation success with receipt: ${JSON.stringify(paid.data.billing)}`);
  } else if (first.status === 200) {
    console.log("Invocation success (used free call).");
  } else {
    throw new Error(`Unexpected status ${first.status} ${JSON.stringify(first.data)}`);
  }

  // Rate from account B
  await request("POST", "/ratings", { agentId, score: 5, comment: "scripted ok" }, sessionB.token);
  console.log("Rating submitted");

  // Fetch recent invocations to validate hashes are surfaced
  const inv = await request("GET", "/invocations", undefined, sessionA.token);
  const match = inv.invocations.find(i => i.agentId === agentId);
  console.log(
    `Latest invocation hashes -> paymentTxHash=${match?.paymentTxHash}, receiptTxHash=${match?.receiptTxHash}`,
  );
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
