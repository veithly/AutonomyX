"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useAccount } from "wagmi";
import { PixelModal } from "~~/components/ui/PixelModal";
import { PixelBadge, PixelButton, PixelCard, PixelDivider, PixelField } from "~~/components/ui/pixel";
import { deleteAgent, getAgent, mintIdentity, updateAgent } from "~~/services/api/agents";
import { mintIdentityWithWallet } from "~~/services/web3/identity";
import { Agent, AgentPricing, AgentStats } from "~~/types/api";

export default function AgentDetailDevPage() {
  const { agentId } = useParams<{ agentId: string }>();
  const router = useRouter();

  const [agent, setAgent] = useState<Agent | null>(null);
  const [pricing, setPricing] = useState<AgentPricing | null>(null);
  const [stats, setStats] = useState<AgentStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [success, setSuccess] = useState<string | undefined>();
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [mintingId, setMintingId] = useState(false);
  const { address } = useAccount();

  const load = async () => {
    try {
      setLoading(true);
      const res = await getAgent(agentId);
      setAgent(res.agent);
      setPricing(res.pricing || null);
      setStats(res.stats || null);
    } catch (err: any) {
      setError(err?.message || "Failed to load agent");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [agentId]);

  const save = async () => {
    if (!agent || !pricing) return;
    setSaving(true);
    setError(undefined);
    setSuccess(undefined);
    try {
      await updateAgent(agent.id, {
        description: agent.description,
        endpointUrl: agent.endpointUrl,
        status: agent.status,
        pricing: {
          pricePerCall: pricing.pricePerCall,
          freeCalls: pricing.freeCalls,
        },
      });
      setSuccess("Saved");
      await load();
    } catch (err: any) {
      setError(err?.message || "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!agent) return;
    setShowDeleteModal(false);
    try {
      setDeleting(true);
      setError(undefined);
      await deleteAgent(agent.id);
      router.push("/console/agents");
    } catch (err: any) {
      setError(err?.message || "Delete failed");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="p-6 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <PixelBadge>Agent</PixelBadge>
          <h1 className="text-2xl font-bold">Agent configuration</h1>
        </div>
        <Link href={`/marketplace/${agentId}`} className="underline">
          View public page
        </Link>
      </div>
      {loading && <div className="text-sm">Loading...</div>}
      {error && <div className="text-sm text-red-600">{error}</div>}
      {success && <div className="text-sm text-green-600">{success}</div>}

      {agent && (
        <PixelCard className="p-4 grid md:grid-cols-2 gap-4">
          <div className="flex flex-col gap-3">
            <PixelField label="Name">
              <input className="pixel-input" value={agent.name} disabled />
            </PixelField>
            <PixelField label="Description">
              <textarea
                className="pixel-textarea"
                value={agent.description}
                onChange={e => setAgent({ ...agent, description: e.target.value })}
              />
            </PixelField>
            <PixelField label="Endpoint URL">
              <input
                className="pixel-input"
                value={agent.endpointUrl || ""}
                onChange={e => setAgent({ ...agent, endpointUrl: e.target.value })}
              />
            </PixelField>
            <PixelField label="Status">
              <select
                className="pixel-select"
                value={agent.status}
                onChange={e => setAgent({ ...agent, status: e.target.value as any })}
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="PAUSED">PAUSED</option>
              </select>
            </PixelField>
            <PixelDivider />
            <div className="space-y-2">
              <div className="text-sm font-semibold">On-chain Identity</div>
              <div className="text-sm">
                {agent.identityTokenId ? (
                  <span className="flex items-center gap-2">
                    <PixelBadge className="bg-green-200 text-green-800 border-green-800 text-[10px]">
                      Verified
                    </PixelBadge>
                    <span className="font-mono text-xs">
                      {agent.identityContract ?? "-"} #{agent.identityTokenId}
                    </span>
                  </span>
                ) : (
                  <span className="text-neutral-600 text-sm">Not minted yet</span>
                )}
              </div>
              {!agent.identityTokenId && (
                <PixelButton
                  className="text-xs"
                  disabled={mintingId}
                  onClick={async () => {
                    setMintingId(true);
                    setError(undefined);
                    try {
                      if (!address) throw new Error("Connect wallet first");
                      const mintRes = await mintIdentityWithWallet({
                        owner: address,
                        org: address,
                        tokenUri: agent.logoUrl ?? "",
                      });
                      const res = await mintIdentity(agent.id, { txHash: mintRes.txHash, tokenId: mintRes.tokenId });
                      setAgent({
                        ...agent,
                        identityChainId: res.identity.chainId,
                        identityContract: res.identity.contract,
                        identityTokenId: res.identity.tokenId,
                      });
                      setSuccess("Identity minted on-chain");
                    } catch (err: any) {
                      setError(err?.message || "Mint failed");
                    } finally {
                      setMintingId(false);
                    }
                  }}
                >
                  {mintingId ? "Minting..." : "Mint on-chain identity"}
                </PixelButton>
              )}
            </div>
          </div>
          {pricing && (
            <div className="flex flex-col gap-3">
              <PixelField label="Price per call (USDC)">
                <input
                  className="pixel-input"
                  value={pricing.pricePerCall}
                  onChange={e => setPricing({ ...pricing, pricePerCall: e.target.value })}
                />
              </PixelField>
              <PixelField label="Free calls">
                <input
                  className="pixel-input"
                  type="number"
                  value={pricing.freeCalls}
                  onChange={e => setPricing({ ...pricing, freeCalls: Number(e.target.value) })}
                />
              </PixelField>
              <PixelField label="Chain / Token">
                <div className="text-sm">ChainId: {pricing.chainId}</div>
                <div className="text-sm">Token: {pricing.tokenAddress}</div>
              </PixelField>
              <PixelDivider />
              <div className="text-sm">Calls 7d: {stats?.calls7d ?? 0}</div>
              <div className="text-sm">Revenue 7d: {stats?.revenue7d ?? "0"} USDC</div>
            </div>
          )}
        </PixelCard>
      )}

      <div className="flex gap-3">
        <PixelButton onClick={save} disabled={saving || loading}>
          {saving ? "Saving..." : "Save changes"}
        </PixelButton>
        <PixelButton variant="secondary" onClick={() => load()}>
          Refresh
        </PixelButton>
        <PixelButton
          variant="ghost"
          className="text-red-600 border-red-600 hover:bg-red-50"
          onClick={() => setShowDeleteModal(true)}
          disabled={deleting || loading}
        >
          {deleting ? "Deleting..." : "Delete agent"}
        </PixelButton>
      </div>

      <PixelModal isOpen={showDeleteModal} onClose={() => setShowDeleteModal(false)} title="Delete Agent?">
        <div className="flex flex-col gap-4">
          <p className="font-mono">Are you sure you want to delete this agent?</p>
          <p className="font-mono text-xs text-red-600 bg-red-50 p-2 border border-red-200">
            Warning: This action cannot be undone. All pricing, stats, and usage history will be permanently removed.
          </p>
          <div className="flex justify-end gap-3 mt-2">
            <PixelButton variant="secondary" onClick={() => setShowDeleteModal(false)} className="text-xs">
              Cancel
            </PixelButton>
            <PixelButton
              onClick={confirmDelete}
              className="text-xs bg-red-600 text-white border-black hover:bg-red-700 shadow-[4px_4px_0px_#000]"
            >
              Confirm Delete
            </PixelButton>
          </div>
        </div>
      </PixelModal>
    </div>
  );
}
