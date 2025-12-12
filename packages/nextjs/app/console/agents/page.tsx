"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAccount } from "wagmi";
import { ReputationScore } from "~~/components/reputation";
import { PixelModal } from "~~/components/ui/PixelModal";
import { PixelTable } from "~~/components/ui/PixelTable";
import { Stickers } from "~~/components/ui/Stickers";
import { PixelBadge, PixelButton } from "~~/components/ui/pixel";
import { deleteAgent, listAgents, mintIdentity } from "~~/services/api/agents";
import { useAuthStore } from "~~/services/store/authStore";
import { mintIdentityWithWallet } from "~~/services/web3/identity";
import { AgentWithMeta } from "~~/types/api";

export default function AgentsListPage() {
  const activeOrg = useAuthStore(state => state.activeOrg);
  const [agents, setAgents] = useState<AgentWithMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [mintingId, setMintingId] = useState<string | null>(null);
  const [error, setError] = useState<string | undefined>();
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [agentToDelete, setAgentToDelete] = useState<string | null>(null);
  const { address } = useAccount();

  const loadAgents = async () => {
    if (!activeOrg) return;
    try {
      setLoading(true);
      const res = await listAgents(activeOrg.id);
      setAgents(res.agents || []);
    } catch (err: any) {
      setError(err?.message || "Failed to load agents");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAgents();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeOrg]);

  const handleDeleteClick = (id: string) => {
    setAgentToDelete(id);
    setShowDeleteModal(true);
  };

  const confirmDelete = async () => {
    if (!agentToDelete) return;
    setShowDeleteModal(false);
    try {
      setDeletingId(agentToDelete);
      setError(undefined);
      await deleteAgent(agentToDelete);
      setAgents(prev => prev.filter(item => ((item as any).agent ?? item).id !== agentToDelete));
    } catch (err: any) {
      setError(err?.message || "Delete failed");
    } finally {
      setDeletingId(null);
      setAgentToDelete(null);
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between flex-wrap gap-4 animate-rise">
        <div>
          <PixelBadge className="!bg-black !text-white font-pixel text-[10px]">Agents</PixelBadge>
          <h1 className="text-3xl font-bold mt-2 font-pixel">Your Agents</h1>
          <p className="text-sm text-neutral-600 font-mono mt-1">
            Manage endpoints, pricing, and visibility in one place.
          </p>
        </div>
        <Link href="/console/agents/new">
          <PixelButton className="shadow-[4px_4px_0px_#000] font-pixel text-xs">
            <Stickers.Sparkle className="inline mr-2" size={12} /> Create Agent
          </PixelButton>
        </Link>
      </div>

      {loading && <div className="text-sm font-pixel animate-pulse">Loading agents...</div>}
      {error && (
        <div className="bg-red-50 border-2 border-red-500 text-red-700 p-4 font-bold flex items-center gap-3 shadow-[4px_4px_0px_#ef4444]">
          <Stickers.Cross />
          {error}
        </div>
      )}

      <div className="animate-rise delay-100">
        <PixelTable
          data={agents.map(a => ({ ...a, id: (a as any).agent?.id ?? (a as any).id ?? "" }))}
          emptyMessage="No agents found. Create one to get started."
          columns={[
            {
              header: "Name",
              accessor: item => {
                const agent = (item as any).agent ?? item;
                return (
                  <div className="flex items-center gap-2">
                    <span className="font-bold font-pixel text-xs">{agent.name}</span>
                    {agent.identityTokenId && (
                      <PixelBadge className="bg-green-200 text-green-800 border-green-800 text-[9px]">
                        On-chain
                      </PixelBadge>
                    )}
                  </div>
                );
              },
            },
            {
              header: "Rating",
              accessor: item => {
                const ratingAvg = (item as any).ratingAvg ?? 0;
                const ratingCount = (item as any).ratingCount ?? 0;
                return <ReputationScore score={ratingAvg} count={ratingCount} size="sm" showCount={true} />;
              },
            },
            {
              header: "Status",
              accessor: item => {
                const agent = (item as any).agent ?? item;
                return (
                  <PixelBadge
                    className={
                      agent.status === "ACTIVE"
                        ? "bg-green-100 text-green-800 border-green-800 text-[10px]"
                        : "bg-neutral-100 text-[10px]"
                    }
                  >
                    {agent.status}
                  </PixelBadge>
                );
              },
            },
            { header: "Calls (7d)", accessor: item => <span className="font-mono">{item.stats?.calls7d ?? 0}</span> },
            {
              header: "Revenue (7d)",
              accessor: item => <span className="font-mono">{item.stats?.revenue7d ?? "0"}</span>,
            },
            {
              header: "Price",
              accessor: item => (
                <span className="font-mono text-xs whitespace-nowrap">
                  {item.pricing?.pricePerCall ?? "-"} {item.pricing?.tokenSymbol || "USDC"}
                </span>
              ),
            },
            {
              header: "Free calls",
              accessor: item => {
                const envFree = Number(
                  process.env.NEXT_PUBLIC_FREE_CALLS_DEFAULT || process.env.FREE_CALLS_DEFAULT || 1,
                );
                const free = item.pricing?.freeCalls ?? envFree ?? 1;
                return <span className="font-mono text-xs">{free}</span>;
              },
            },
            {
              header: "Actions",
              className: "text-right",
              accessor: item => {
                const agent = (item as any).agent ?? item;
                return (
                  <div className="flex gap-3 justify-end items-center font-pixel text-[10px]">
                    <Link href={`/console/agents/${agent.id}`} className="hover:underline hover:text-blue-600">
                      DEBUG
                    </Link>
                    <Link href={`/agents/${agent.id}`} className="hover:underline hover:text-blue-600">
                      INVOKE
                    </Link>
                    {!agent.identityTokenId && (
                      <button
                        onClick={async () => {
                          setMintingId(agent.id);
                          setError(undefined);
                          try {
                            if (!address) throw new Error("Connect wallet first");
                            const mintRes = await mintIdentityWithWallet({
                              owner: address,
                              org: address,
                              tokenUri: agent.logoUrl ?? "",
                            });
                            const res = await mintIdentity(agent.id, {
                              txHash: mintRes.txHash,
                              tokenId: mintRes.tokenId,
                            });
                            setAgents(prev =>
                              prev.map(item => {
                                const ag = (item as any).agent ?? item;
                                if (ag.id !== agent.id) return item;
                                const updated = {
                                  ...(item as any),
                                  agent: {
                                    ...ag,
                                    identityTokenId: res.identity.tokenId,
                                    identityContract: res.identity.contract,
                                  },
                                };
                                return updated;
                              }),
                            );
                          } catch (err: any) {
                            setError(err?.message || "Mint failed");
                          } finally {
                            setMintingId(null);
                          }
                        }}
                        disabled={mintingId === agent.id}
                        className="text-green-700 hover:underline disabled:opacity-50"
                      >
                        {mintingId === agent.id ? "MINTING..." : "MINT ID"}
                      </button>
                    )}
                    <button
                      onClick={() => handleDeleteClick(agent.id)}
                      disabled={deletingId === agent.id}
                      className="text-red-600 hover:text-red-800 hover:underline disabled:opacity-50"
                    >
                      {deletingId === agent.id ? "..." : "DELETE"}
                    </button>
                  </div>
                );
              },
            },
          ]}
        />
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
