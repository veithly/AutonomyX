"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAccount } from "wagmi";
import { PixelModal } from "~~/components/ui/PixelModal";
import { PixelBadge, PixelButton, PixelCard, PixelField } from "~~/components/ui/pixel";
import { createAgent, mintIdentity } from "~~/services/api/agents";
import { useAuthStore } from "~~/services/store/authStore";
import { mintIdentityWithWallet } from "~~/services/web3/identity";

export default function NewAgentPage() {
  const router = useRouter();
  const activeOrg = useAuthStore(state => state.activeOrg);
  const { address } = useAccount();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Code");
  const [endpointUrl, setEndpointUrl] = useState("");
  const [endpointAuthType, setEndpointAuthType] = useState("API_KEY");
  const [endpointAuthHeader, setEndpointAuthHeader] = useState("x-api-key");
  const [apiKeyId, setApiKeyId] = useState("");
  const [price, setPrice] = useState("0.10");
  const defaultFree = Number(process.env.NEXT_PUBLIC_FREE_CALLS_DEFAULT || process.env.FREE_CALLS_DEFAULT || 1);
  const [freeCalls, setFreeCalls] = useState(isNaN(defaultFree) ? 1 : defaultFree);
  const [chainId, setChainId] = useState(1315); // Story Aeneid Testnet
  const [tokenAddress, setTokenAddress] = useState("0x9B1C162Da3c6Cf58bdaa6d9a6d6ff169c327692f"); // TestUSDC on Story
  const [tokenSymbol, setTokenSymbol] = useState("tUSDC");
  const [decimals, setDecimals] = useState(6);
  const [publish, setPublish] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [minting, setMinting] = useState(false);
  const [createdAgentId, setCreatedAgentId] = useState<string | null>(null);
  const [showMintPrompt, setShowMintPrompt] = useState(false);

  const submit = async () => {
    if (!activeOrg) {
      setError("No active org. Please login.");
      return;
    }
    setLoading(true);
    setError(undefined);
    try {
      const payload = {
        orgId: activeOrg.id,
        name,
        description,
        logoUrl: "",
        category,
        endpointType: "HTTP",
        endpointUrl,
        endpointAuthType,
        endpointAuthConfig: endpointAuthType === "NONE" ? null : { headerName: endpointAuthHeader, apiKeyId },
        pricing: {
          chainId,
          tokenAddress,
          tokenSymbol,
          decimals,
          pricePerCall: price,
          freeCalls,
        },
        publishToMarketplace: publish,
      } as any;
      const res = await createAgent(payload);
      setCreatedAgentId(res.agent.id);
      setShowMintPrompt(true);
    } catch (err: any) {
      setError(err?.message || "Create failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 md:p-8 flex flex-col gap-4 animate-rise">
      <PixelBadge>New Agent</PixelBadge>
      <h1 className="text-3xl font-bold">Create a new Agent</h1>
      <PixelCard className="p-4 grid md:grid-cols-2 gap-4">
        <div className="flex flex-col gap-3">
          <PixelField label="Name" required>
            <input
              className="pixel-input"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Contract Audit Agent"
            />
          </PixelField>
          <PixelField label="Description" required>
            <textarea className="pixel-textarea" value={description} onChange={e => setDescription(e.target.value)} />
          </PixelField>
          <PixelField label="Category">
            <select className="pixel-select" value={category} onChange={e => setCategory(e.target.value)}>
              <option>Code</option>
              <option>NLP</option>
              <option>Data</option>
              <option>Tools</option>
              <option>Trading</option>
            </select>
          </PixelField>
          <PixelField label="Endpoint URL" required>
            <input
              className="pixel-input"
              value={endpointUrl}
              onChange={e => setEndpointUrl(e.target.value)}
              placeholder="https://your-agent.com/invoke"
            />
          </PixelField>
          <PixelField label="Auth type">
            <select
              className="pixel-select"
              value={endpointAuthType}
              onChange={e => setEndpointAuthType(e.target.value)}
            >
              <option value="NONE">NONE</option>
              <option value="API_KEY">API_KEY</option>
              <option value="BEARER_TOKEN">BEARER_TOKEN</option>
            </select>
          </PixelField>
          {endpointAuthType !== "NONE" && (
            <div className="grid grid-cols-2 gap-2">
              <PixelField label="Header name">
                <input
                  className="pixel-input"
                  value={endpointAuthHeader}
                  onChange={e => setEndpointAuthHeader(e.target.value)}
                />
              </PixelField>
              <PixelField label="API Key Id / token">
                <input className="pixel-input" value={apiKeyId} onChange={e => setApiKeyId(e.target.value)} />
              </PixelField>
            </div>
          )}
        </div>
        <div className="flex flex-col gap-3">
          <PixelField label="Price per call" required>
            <input className="pixel-input" value={price} onChange={e => setPrice(e.target.value)} />
          </PixelField>
          <div className="grid grid-cols-2 gap-2">
            <PixelField label="Token symbol">
              <input className="pixel-input" value={tokenSymbol} onChange={e => setTokenSymbol(e.target.value)} />
            </PixelField>
            <PixelField label="Decimals">
              <input
                className="pixel-input"
                type="number"
                value={decimals}
                onChange={e => setDecimals(Number(e.target.value))}
              />
            </PixelField>
          </div>
          <PixelField label="Free calls">
            <input
              className="pixel-input"
              type="number"
              value={freeCalls}
              onChange={e => setFreeCalls(Number(e.target.value))}
            />
          </PixelField>
          <PixelField label="Chain ID">
            <input
              className="pixel-input"
              type="number"
              value={chainId}
              onChange={e => setChainId(Number(e.target.value))}
            />
          </PixelField>
          <PixelField label="Token address" hint="USDC token contract">
            <input className="pixel-input" value={tokenAddress} onChange={e => setTokenAddress(e.target.value)} />
          </PixelField>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={publish} onChange={e => setPublish(e.target.checked)} />
            Publish to Marketplace
          </label>
          <PixelCard className="p-3 soft">
            <div className="font-semibold text-[var(--px-black)]">On-chain identity (ERC-8004)</div>
            <div className="text-xs text-neutral-600 dark:text-neutral-400">
              ERC-8004 uses an ERC-721 Identity Registry plus Agent Card metadata. We&apos;ll ask after creation if you
              want to mint; you can also mint later from the agents list.
            </div>
          </PixelCard>
        </div>
      </PixelCard>
      {error && <div className="text-sm text-red-600">{error}</div>}
      <div className="flex gap-3">
        <PixelButton disabled={loading} onClick={submit}>
          {loading ? "Creating..." : "Create & Deploy"}
        </PixelButton>
        <PixelButton variant="secondary" onClick={() => router.back()}>
          Cancel
        </PixelButton>
      </div>

      <PixelModal isOpen={showMintPrompt} onClose={() => setShowMintPrompt(false)} title="Mint on-chain identity?">
        <div className="space-y-3">
          <p className="font-mono text-sm">
            Your agent was created successfully. Minting an ERC-8004 identity adds a verified badge in the marketplace
            and enables on-chain receipts.
          </p>
          <div className="flex justify-end gap-3">
            <PixelButton
              variant="secondary"
              onClick={() => {
                setShowMintPrompt(false);
                if (createdAgentId) router.push(`/console/agents/${createdAgentId}`);
              }}
            >
              Later
            </PixelButton>
            <PixelButton
              disabled={minting}
              onClick={async () => {
                if (!createdAgentId) return;
                if (!address) {
                  setError("Connect wallet first");
                  return;
                }
                setMinting(true);
                try {
                  const mintRes = await mintIdentityWithWallet({
                    owner: address,
                    org: address,
                    tokenUri: "",
                  });
                  await mintIdentity(createdAgentId, { txHash: mintRes.txHash, tokenId: mintRes.tokenId });
                  setShowMintPrompt(false);
                  router.push(`/console/agents/${createdAgentId}`);
                } catch (err: any) {
                  setError(err?.message || "Mint failed");
                } finally {
                  setMinting(false);
                }
              }}
            >
              {minting ? "Minting..." : "Mint now"}
            </PixelButton>
          </div>
        </div>
      </PixelModal>
    </div>
  );
}
