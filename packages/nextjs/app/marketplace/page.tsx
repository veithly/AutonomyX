"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { MatrixRain } from "~~/components/ui/MatrixRain";
import { ReputationScore } from "~~/components/reputation";
import { Stickers } from "~~/components/ui/Stickers";
import { PixelBadge, PixelButton, PixelCard, PixelDivider } from "~~/components/ui/pixel";
import { listPublicAgents } from "~~/services/api/agents";
import { AgentWithMeta } from "~~/types/api";

const categories = ["All", "NLP", "Code", "Trading", "Data", "Tools"];
const sorts = [
  { label: "Top score", value: "score" },
  { label: "Revenue (7d)", value: "revenue" },
  { label: "Success rate", value: "success" },
  { label: "Rating", value: "rating" },
  { label: "Price low → high", value: "price_asc" },
  { label: "Price high → low", value: "price_desc" },
  { label: "Newest", value: "new" },
];

export default function MarketplacePage() {
  const [agents, setAgents] = useState<AgentWithMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | undefined>();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [sort, setSort] = useState("score");
  const [tokenSymbol, setTokenSymbol] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");

  useEffect(() => {
    const run = async () => {
      try {
        setLoading(true);
        const res = await listPublicAgents({
          category: category === "All" ? undefined : category,
          sort,
          search,
          tokenSymbol: tokenSymbol || undefined,
          minPrice: minPrice || undefined,
          maxPrice: maxPrice || undefined,
        });
        setAgents(res.agents || []);
      } catch (err: any) {
        setError(err?.message || "Failed to load agents");
      } finally {
        setLoading(false);
      }
    };
    run();
  }, [category, sort, search, tokenSymbol, minPrice, maxPrice]);

  const filtered = useMemo(() => agents, [agents]);

  return (
    <div className="section-max px-6 py-12 flex flex-col gap-10 min-h-screen relative">
      <MatrixRain />
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 animate-rise">
        <div className="relative">
          <div className="absolute -left-10 top-0 hidden md:block animate-pixel-bounce">
            <Stickers.Star size={24} />
          </div>
          <div className="flex items-center gap-3 mb-2">
            <PixelBadge className="!bg-black !text-white !border-black">Marketplace</PixelBadge>
            <span className="text-sm font-bold flex items-center gap-1 font-pixel">
              <div className="w-2 h-2 bg-green-500 animate-pulse" /> LIVE
            </span>
          </div>
          <h1 className="text-4xl md:text-5xl font-black uppercase leading-tight tracking-tight font-pixel">
            Find & Pay Agents
          </h1>
          <p className="text-xl text-neutral-600 font-medium mt-2">Search by name, tag, or use case. Receipts on L2.</p>
        </div>
        <Link href="/console">
          <PixelButton className="text-lg shadow-[6px_6px_0px_#000] font-pixel">
            <Stickers.Sparkle className="inline mr-2" size={18} /> Publish Agent
          </PixelButton>
        </Link>
      </div>

      <PixelCard className="p-6 bg-white flex flex-col gap-4 animate-rise border-2 shadow-[8px_8px_0px_#000]">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="relative flex-1">
            <input
              className="pixel-input w-full text-lg border-2 shadow-[4px_4px_0px_#000]"
              style={{ paddingLeft: "3rem" }}
              placeholder="Search agents (e.g. contract audit, data fetch)..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
            <div className="absolute left-4 top-1/2 transform -translate-y-1/2 opacity-50 pointer-events-none">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M10 18a8 8 0 100-16 8 8 0 000 16zm-7-8a7 7 0 1114 0 7 7 0 01-14 0z" />
                <path d="M21 21l-6-6" stroke="currentColor" strokeWidth="4" strokeLinecap="square" />
              </svg>
            </div>
          </div>

          <div className="grid grid-cols-2 md:flex gap-4">
            <select
              className="pixel-select font-bold uppercase font-pixel"
              value={category}
              onChange={e => setCategory(e.target.value)}
            >
              {categories.map(c => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <select
              className="pixel-select font-bold uppercase font-pixel"
              value={sort}
              onChange={e => setSort(e.target.value)}
            >
              {sorts.map(s => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Advanced filters toggle could go here, kept simple for now */}
        <div className="flex gap-2 overflow-x-auto pb-2">
          <input
            className="pixel-input w-24 text-sm font-pixel"
            placeholder="SYMBOL"
            value={tokenSymbol}
            onChange={e => setTokenSymbol(e.target.value)}
          />
          <input
            className="pixel-input w-24 text-sm font-pixel"
            placeholder="MIN $"
            value={minPrice}
            onChange={e => setMinPrice(e.target.value)}
          />
          <input
            className="pixel-input w-24 text-sm font-pixel"
            placeholder="MAX $"
            value={maxPrice}
            onChange={e => setMaxPrice(e.target.value)}
          />
        </div>
      </PixelCard>

      <PixelDivider />

      {loading && (
        <div className="text-center py-20 animate-pulse">
          <Stickers.Loading className="mx-auto mb-4" size={48} />
          <div className="font-bold text-xl uppercase font-pixel">Loading agents...</div>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border-2 border-red-500 p-6 text-center text-red-600 font-bold shadow-[4px_4px_0px_#ef4444]">
          <Stickers.Cross className="mx-auto mb-2" size={32} />
          {error}
        </div>
      )}

      <div className="grid md:grid-cols-3 gap-6">
        {!loading &&
          filtered.map(item => (
            <Link key={item.agent.id} href={`/marketplace/${item.agent.id}`} className="h-full">
              <PixelCard className="p-6 bg-white h-full hover-lift flex flex-col border-2 shadow-[6px_6px_0px_#000]">
                <div className="flex items-start justify-between gap-4 mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-black text-white flex items-center justify-center font-bold text-xl border-2 border-black shadow-[2px_2px_0px_#000] font-pixel">
                      {item.agent.name.substring(0, 1)}
                    </div>
                    <div className="font-black text-xl leading-tight uppercase tracking-tight line-clamp-1 flex items-center gap-2">
                      {item.agent.name}
                      {item.agent.identityVerified && (
                        <span className="text-[9px] px-2 py-0.5 rounded-full bg-green-200 text-green-800 border border-green-800">
                          On-chain ✓
                        </span>
                      )}
                    </div>
                  </div>
                  <PixelBadge className="bg-neutral-100">
                    {item.pricing?.pricePerCall
                      ? `${item.pricing?.pricePerCall} ${item.pricing?.tokenSymbol || "TKN"}`
                      : "FREE"}
                  </PixelBadge>
                </div>

                <p className="text-neutral-600 font-medium line-clamp-3 mb-6 flex-1 border-l-2 border-neutral-200 pl-3 italic">
                  &ldquo;{item.agent.description}&rdquo;
                </p>

                <div className="mt-auto pt-4 border-t-2 border-black border-dashed grid grid-cols-2 gap-4 text-xs font-bold uppercase tracking-wide text-neutral-500">
                  <div className="flex flex-col">
                    <span className="font-pixel text-[10px]">Category</span>
                    <span className="text-black">{item.agent.category || "General"}</span>
                  </div>
                  <div className="flex flex-col text-right">
                    <span className="font-pixel text-[10px]">Success Rate</span>
                    <span className="text-black">
                      {item.stats ? Math.round((item.stats.successRate || 0) * 100) + "%" : "-"}
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span className="font-pixel text-[10px]">Calls</span>
                    <span className="text-black">{item.stats?.totalCalls ?? 0}</span>
                  </div>
                  <div className="flex flex-col text-right">
                    <span className="font-pixel text-[10px]">Rating</span>
                    <ReputationScore
                      score={item.ratingAvg}
                      count={item.ratingCount}
                      size="sm"
                      showCount={true}
                      className="justify-end"
                    />
                  </div>
                </div>
              </PixelCard>
            </Link>
          ))}
      </div>

      {!loading && filtered.length === 0 && (
        <div className="text-center py-20 bg-neutral-50 border-2 border-black border-dashed">
          <div className="text-4xl mb-4">🧐</div>
          <div className="font-bold text-xl uppercase mb-2 font-pixel">No agents found</div>
          <p className="text-neutral-600 mb-6">Try adjusting your filters or search terms.</p>
          <PixelButton
            onClick={() => {
              setSearch("");
              setCategory("All");
            }}
            variant="secondary"
          >
            Clear Filters
          </PixelButton>
        </div>
      )}
    </div>
  );
}
