import { wagmiConfig } from "./wagmiConfig";
import { Address, decodeEventLog } from "viem";
import { waitForTransactionReceipt, writeContract } from "wagmi/actions";
import deployedContracts from "~~/contracts/deployedContracts";
import scaffoldConfig from "~~/scaffold.config";

export const identityAbi = [
  {
    type: "function",
    name: "mintAgentIdentity",
    stateMutability: "nonpayable",
    inputs: [
      { name: "owner_", type: "address" },
      { name: "org_", type: "address" },
      { name: "tokenUri", type: "string" },
    ],
    outputs: [{ name: "agentId", type: "uint256" }],
  },
  {
    type: "event",
    name: "AgentIdentityCreated",
    inputs: [
      { name: "agentId", type: "uint256", indexed: true },
      { name: "owner", type: "address", indexed: true },
      { name: "org", type: "address", indexed: true },
      { name: "tokenUri", type: "string", indexed: false },
    ],
    anonymous: false,
  },
] as const;

const transferTopic = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";

function extractTokenId(logs: any[], registry: string) {
  const lower = registry.toLowerCase();
  for (const log of logs) {
    if ((log as any).address?.toLowerCase?.() !== lower) continue;
    const topics = (log as any).topics || [];
    if (topics[0]?.toLowerCase?.() === transferTopic && topics.length >= 4) {
      try {
        return BigInt(topics[3]).toString();
      } catch {
        /* ignore */
      }
    }
    try {
      const decoded = decodeEventLog({ abi: identityAbi, data: (log as any).data, topics });
      const tid = (decoded as any)?.args?.agentId?.toString?.();
      if (tid) return tid;
    } catch {
      /* skip */
    }
  }
  return undefined;
}

export async function mintIdentityWithWallet(args: { owner: Address; org: Address; tokenUri: string }) {
  const chainId = scaffoldConfig.targetNetworks[0].id;
  const registry = (deployedContracts as any)?.[chainId]?.AgentIdentityRegistry?.address as Address | undefined;
  if (!registry) throw new Error("Identity registry address not configured");

  const hash = await writeContract(wagmiConfig, {
    address: registry,
    abi: identityAbi,
    functionName: "mintAgentIdentity",
    args: [args.owner, args.org, args.tokenUri],
    chainId,
  });

  const receipt = await waitForTransactionReceipt(wagmiConfig, { hash });
  const tokenId = extractTokenId(receipt.logs as any[], registry);
  return { txHash: hash, tokenId };
}
