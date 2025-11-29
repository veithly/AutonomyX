import { NextResponse } from "next/server";
import { createPublicClient, http } from "viem";
import deployedContracts from "~~/contracts/deployedContracts";
import { prisma } from "~~/src/lib/prisma";

export const runtime = "nodejs";

export async function GET() {
  const checks: Record<string, { ok: boolean; detail?: string }> = {};

  try {
    await prisma.$queryRaw`SELECT 1`;
    checks.db = { ok: true };
  } catch (e: any) {
    checks.db = { ok: false, detail: e?.message };
  }

  const rpcUrl = process.env.RPC_URL;
  if (rpcUrl) {
    try {
      const chainId = Number(Object.keys(deployedContracts)[0] || 1);
      const isMonad = chainId === 10143;
      const client = createPublicClient({
        chain: {
          id: chainId,
          name: isMonad ? "Monad Testnet" : "health",
          nativeCurrency: isMonad
            ? { name: "Monad", symbol: "MON", decimals: 18 }
            : { name: "ETH", symbol: "ETH", decimals: 18 },
          rpcUrls: { default: { http: [rpcUrl], webSocket: [] } },
        },
        transport: http(rpcUrl),
      });
      await client.getBlockNumber();
      checks.rpc = { ok: true };
    } catch (e: any) {
      checks.rpc = { ok: false, detail: e?.message };
    }
  } else {
    checks.rpc = { ok: true, detail: "RPC_URL not set (ignored)" };
  }

  checks.openai = { ok: true, detail: process.env.OPENAI_API_KEY ? "set" : "not set (ignored)" };

  const degraded = checks.db && !checks.db.ok;
  return NextResponse.json({ status: degraded ? "degraded" : "ok", checks });
}
