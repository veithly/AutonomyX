import deployedContracts from "../../contracts/deployedContracts";
import {
  Chain,
  Hex,
  PublicClient,
  WalletClient,
  createPublicClient,
  createWalletClient,
  decodeEventLog,
  http,
  parseUnits,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";

type IdentityResult = { chainId: number; contract: string; tokenId: string; txHash: string };
type ReceiptResult = { chainId: number; contract: string; receiptId: string; txHash: string };

const rpcUrl = process.env.RPC_URL;
const verifyPayments = (process.env.VERIFY_PAYMENTS || "false").toLowerCase() === "true";
const paymentVaultAddress = process.env.PAYMENT_VAULT_ADDRESS;
const disableOnchain = (process.env.DISABLE_ONCHAIN || "false").toLowerCase() === "true";
const forcedChainId = process.env.CHAIN_ID ? Number(process.env.CHAIN_ID) : undefined;
const overrideIdentity = undefined;
const overrideReceipt = undefined;
const overrideReputation = undefined;

// Minimal ABIs
const identityAbi = [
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
  {
    type: "function",
    name: "nextAgentId",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "ownerOf",
    stateMutability: "view",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [{ name: "owner", type: "address" }],
  },
];
const transferTopic = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";

const receiptAbi = [
  {
    type: "function",
    name: "recordReceipt",
    stateMutability: "nonpayable",
    inputs: [
      { name: "agentId", type: "uint256" },
      { name: "caller", type: "address" },
      { name: "token", type: "address" },
      { name: "amount", type: "uint256" },
      { name: "requestHash", type: "bytes32" },
      { name: "paymentTxHash", type: "bytes32" },
    ],
    outputs: [{ name: "receiptId", type: "uint256" }],
  },
];

const reputationAbi = [
  {
    type: "function",
    name: "submitFeedback",
    stateMutability: "nonpayable",
    inputs: [
      { name: "agentId", type: "uint256" },
      { name: "caller", type: "address" },
      { name: "score", type: "uint8" },
      { name: "requestHash", type: "bytes32" },
      { name: "paymentTxHash", type: "bytes32" },
      { name: "comment", type: "string" },
    ],
    outputs: [{ name: "index", type: "uint256" }],
  },
];

const erc20Abi = [
  {
    type: "function",
    stateMutability: "view",
    name: "balanceOf",
    inputs: [{ name: "", type: "address" }],
    outputs: [{ type: "uint256" }],
  },
];

const vaultAbi = [
  {
    type: "function",
    stateMutability: "nonpayable",
    name: "withdraw",
    inputs: [
      { name: "token", type: "address" },
      { name: "amount", type: "uint256" },
      { name: "to", type: "address" },
    ],
    outputs: [],
  },
];

function getChainId(): number {
  if (forcedChainId) return forcedChainId;
  const first = Object.keys(deployedContracts)[0];
  return first ? parseInt(first) : 31337;
}

function getChainConfig(chainId?: number): Chain {
  const id = chainId ?? getChainId();
  const isMonad = id === 10143;
  return {
    id,
    name: isMonad ? "Monad Testnet" : `chain-${id}`,
    nativeCurrency: isMonad
      ? { name: "Monad", symbol: "MON", decimals: 18 }
      : { name: "ETH", symbol: "ETH", decimals: 18 },
    rpcUrls: { default: { http: rpcUrl ? [rpcUrl] : [], webSocket: [] } },
  } as Chain;
}

function getPublic(): PublicClient | null {
  if (!rpcUrl) return null;
  return createPublicClient({ chain: getChainConfig(), transport: http(rpcUrl) });
}

function getWalletClient(chainId?: number): WalletClient | null {
  if (!rpcUrl) return null;
  const envPk = process.env.DEPLOYER_PRIVATE_KEY?.trim();
  const pk =
    (envPk && envPk.startsWith("0x") && envPk.length === 66 ? envPk : undefined) ||
    "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";
  const account = privateKeyToAccount(pk as `0x${string}`);
  return createWalletClient({ chain: getChainConfig(chainId), transport: http(rpcUrl), account });
}

async function extractTokenIdFromLogs(logs: any[], contract: string, ownerAddress?: string) {
  const lower = contract.toLowerCase();
  for (const log of logs) {
    if ((log as any).address?.toLowerCase?.() !== lower) continue;
    const topics = (log as any).topics || [];
    // ERC721 Transfer event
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
      // skip non‑matching events
    }
  }
  // Fallback: read nextAgentId-1 and verify owner if possible
  const client = getPublic();
  if (!client) return undefined;
  try {
    const nextId = (await client.readContract({
      abi: identityAbi,
      address: contract as `0x${string}`,
      functionName: "nextAgentId",
      args: [],
    })) as bigint;
    if (nextId === 0n) return undefined;
    const candidate = nextId - 1n;
    if (candidate <= 0n) return undefined;
    if (ownerAddress) {
      const owner = (await client.readContract({
        abi: identityAbi,
        address: contract as `0x${string}`,
        functionName: "ownerOf",
        args: [candidate],
      })) as string;
      if (owner.toLowerCase() !== ownerAddress.toLowerCase()) return undefined;
    }
    return candidate.toString();
  } catch {
    return undefined;
  }
}

export const onchainService = {
  async createIdentity(params: {
    orgId: string;
    agentId: string;
    ownerAddress: string;
    metadataUri: string;
  }): Promise<IdentityResult> {
    if (disableOnchain) return { chainId: getChainId(), contract: "0xidentity", tokenId: "0", txHash: "0x" };
    const chainId = getChainId();
    const contract =
      overrideIdentity || (deployedContracts as Record<number, any>)?.[chainId]?.AgentIdentityRegistry?.address;
    const wallet = getWalletClient(chainId);
    if (!wallet || !contract) {
      throw new Error("On-chain signer not configured");
    }
    if (!params.ownerAddress || params.ownerAddress === "0x0000000000000000000000000000000000000000") {
      throw new Error("Missing owner wallet address");
    }
    const txHash = await wallet.writeContract({
      abi: identityAbi,
      address: contract as `0x${string}`,
      functionName: "mintAgentIdentity",
      args: [params.ownerAddress as `0x${string}`, params.ownerAddress as `0x${string}`, params.metadataUri],
      chain: getChainConfig(chainId),
      account: wallet.account as any,
    });
    const publicClient = getPublic();
    if (!publicClient) {
      return { chainId, contract, tokenId: "0", txHash };
    }
    const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });
    const tokenId = await extractTokenIdFromLogs(receipt.logs, contract as string, params.ownerAddress);
    if (!tokenId) throw new Error("Unable to parse tokenId from mint transaction");
    return { chainId, contract, tokenId, txHash };
  },

  async parseIdentityMintTx(params: {
    txHash: string;
    contract?: string;
  }): Promise<IdentityResult & { owner?: string; org?: string }> {
    const client = getPublic();
    const contract =
      params.contract ||
      overrideIdentity ||
      (deployedContracts as Record<number, any>)?.[getChainId()]?.AgentIdentityRegistry?.address;
    if (!client || !contract) throw new Error("RPC or registry address not configured");
    const receipt = await client.waitForTransactionReceipt({ hash: params.txHash as Hex });
    const tokenId = await extractTokenIdFromLogs(receipt.logs, contract as string);
    if (!tokenId) throw new Error("Registry event not found in transaction");
    let owner: string | undefined;
    let org: string | undefined;
    for (const log of receipt.logs) {
      if ((log as any).address?.toLowerCase?.() !== (contract as string).toLowerCase()) continue;
      try {
        const decoded = decodeEventLog({ abi: identityAbi, data: (log as any).data, topics: (log as any).topics });
        if ((decoded as any).eventName === "AgentIdentityCreated") {
          owner = (decoded as any).args?.owner as string | undefined;
          org = (decoded as any).args?.org as string | undefined;
          break;
        }
      } catch {
        /* ignore */
      }
    }
    return { chainId: receipt.chainId ?? getChainId(), contract, tokenId, txHash: params.txHash, owner, org };
  },

  async recordReceipt(params: {
    agentId: string;
    identityTokenId: string;
    caller: string;
    tokenAddress: string;
    amount: string;
    chainId: number;
    requestHash: string;
    paymentTxHash: string;
    decimals?: number;
  }): Promise<ReceiptResult> {
    if (disableOnchain)
      return { chainId: params.chainId, contract: "0xreceipt", receiptId: "0", txHash: params.paymentTxHash };
    const contract =
      overrideReceipt || (deployedContracts as Record<number, any>)?.[params.chainId]?.AgentReceiptRegistry?.address;
    const wallet = getWalletClient(params.chainId);
    const decimals = params.decimals ?? 18;
    if (wallet && contract) {
      try {
        const txHash = await wallet.writeContract({
          abi: receiptAbi,
          address: contract as `0x${string}`,
          functionName: "recordReceipt",
          args: [
            BigInt(params.identityTokenId),
            params.caller as `0x${string}`,
            params.tokenAddress as `0x${string}`,
            parseUnits(params.amount, decimals),
            params.requestHash as Hex,
            params.paymentTxHash as Hex,
          ],
          chain: getChainConfig(params.chainId),
          account: wallet.account as any,
        });
        const publicClient = getPublic();
        const receipt = publicClient ? await publicClient.waitForTransactionReceipt({ hash: txHash }) : null;
        const receiptId = (receipt?.logs?.[0] as any)?.args?.receiptId?.toString?.() ?? "0";
        return { chainId: params.chainId, contract, receiptId, txHash };
      } catch {
        // fall through to stub
      }
    }
    return { chainId: params.chainId, contract: contract ?? "0xreceipt", receiptId: "0", txHash: params.paymentTxHash };
  },

  async verifyPayment(params: {
    tokenAddress: string;
    from: string;
    to: string;
    amount: string;
    decimals?: number;
  }): Promise<boolean> {
    if (!verifyPayments) return true;
    const client = getPublic();
    if (!client) return false;
    try {
      const bal = (await client.readContract({
        abi: erc20Abi,
        address: params.tokenAddress as `0x${string}`,
        functionName: "balanceOf",
        args: [params.to as `0x${string}`],
      })) as bigint;
      const dec = params.decimals ?? 18;
      return bal >= parseUnits(params.amount, dec);
    } catch {
      return false;
    }
  },

  async transferPayout(params: {
    orgId: string;
    tokenAddress: string;
    to: string;
    amount: string;
    chainId: number;
  }): Promise<{ txHash: string }> {
    const wallet = paymentVaultAddress ? getWalletClient(params.chainId) : null;
    if (wallet && paymentVaultAddress) {
      const txHash = await wallet.writeContract({
        abi: vaultAbi,
        address: paymentVaultAddress as `0x${string}`,
        functionName: "withdraw",
        args: [params.tokenAddress as `0x${string}`, parseUnits(params.amount, 18), params.to as `0x${string}`],
        chain: getChainConfig(params.chainId),
        account: wallet.account as any,
      });
      const publicClient = getPublic();
      if (publicClient) await publicClient.waitForTransactionReceipt({ hash: txHash });
      return { txHash };
    }
    return { txHash: "0x" };
  },

  async recordFeedback(params: {
    agentId: string;
    caller: string;
    score: number;
    requestHash?: string;
    paymentTxHash?: string;
    comment?: string;
    chainId?: number;
  }): Promise<{ txHash: string }> {
    if (disableOnchain) return { txHash: "0x" };
    const chainId = params.chainId ?? getChainId();
    const contract =
      overrideReputation || (deployedContracts as Record<number, any>)?.[chainId]?.AgentReputationRegistry?.address;
    const wallet = getWalletClient(chainId);
    if (wallet && contract) {
      try {
        const txHash = await wallet.writeContract({
          abi: reputationAbi,
          address: contract as `0x${string}`,
          functionName: "submitFeedback",
          args: [
            BigInt(params.agentId),
            params.caller as `0x${string}`,
            params.score,
            (params.requestHash ?? zeroHash) as Hex,
            (params.paymentTxHash ?? zeroHash) as Hex,
            params.comment ?? "",
          ],
          chain: getChainConfig(chainId),
          account: wallet.account as any,
        });
        const publicClient = getPublic();
        if (publicClient) await publicClient.waitForTransactionReceipt({ hash: txHash });
        return { txHash };
      } catch {
        // swallow
      }
    }
    return { txHash: "0x" };
  },
};
