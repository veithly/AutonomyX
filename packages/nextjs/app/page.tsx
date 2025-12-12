"use client";

import { useState } from "react";
import Link from "next/link";
import { MatrixRain } from "~~/components/ui/MatrixRain";
import { PaymentRequired } from "~~/components/PaymentRequired";
import { Stickers } from "~~/components/ui/Stickers";
import { PixelBadge, PixelButton, PixelCard } from "~~/components/ui/pixel";

const heroItems = [
  { title: "Agent Identity", text: "ERC-8004 compatible on-chain identity & reputation." },
  { title: "x402 Payments", text: "Built-in 402 → pay → invoke loop with USDC." },
  { title: "Enterprise Control", text: "Budgets, audit trails and policy guardrails." },
];

const scenarios = [
  {
    title: "Metered API",
    desc: "Flip on pricing and start charging instantly, with on-chain receipts.",
    price: "From 0.10 USDC / call",
    icon: <Stickers.Sparkle size={32} />,
  },
  {
    title: "Agent Pipelines",
    desc: "Research agents pay downstream agents, unified billing & splits.",
    price: "Per downstream call",
    icon: <Stickers.ArrowRight size={32} />,
  },
  {
    title: "Enterprise",
    desc: "Set monthly budgets, enable/disable agents, export invoices & audits.",
    price: "Budgets & alerts",
    icon: <Stickers.Star size={32} />,
  },
];

const steps = [
  "Sign up / connect wallet, create org",
  "Create Agent → set endpoint & pricing",
  "Publish to Marketplace or enable in Enterprise Catalog",
  "Invoke → 402 → pay → on-chain receipt",
];

export default function Home() {
  const [demoPaid, setDemoPaid] = useState<string | null>(null);
  const demoSession = {
    id: "demo",
    chainId: 1315, // Story Aeneid Testnet
    tokenAddress: "0x9B1C162Da3c6Cf58bdaa6d9a6d6ff169c327692f", // TestUSDC on Story
    tokenSymbol: "tUSDC",
    decimals: 6,
    price: "0.10",
    paymentTargetAddress: "0x28B4ADF3633362865f121E3F3D74B68372C55116", // x402 receiver
  };

  return (
    <div className="flex flex-col min-h-screen font-sans relative">
      <MatrixRain />
      {/* Hero Section */}
      <section className="relative border-b-2 border-[var(--px-outline)] overflow-hidden grid-hero py-20 md:py-32 px-6">
        {/* Decorative elements */}
        <div className="absolute top-10 right-10 animate-pixel-bounce hidden md:block">
          <Stickers.Star size={48} />
        </div>
        <div
          className="absolute bottom-10 left-10 animate-pixel-bounce hidden md:block"
          style={{ animationDelay: "1s" }}
        >
          <Stickers.Sparkle size={48} />
        </div>

        <div className="section-max grid md:grid-cols-2 gap-16 items-center relative z-10">
          <div className="flex flex-col gap-8">
            <div className="flex gap-3 flex-wrap">
              <PixelBadge className="!bg-[var(--px-black)] !text-[var(--px-white)] !border-[var(--px-outline)]">
                x402 · ERC-8004
              </PixelBadge>
              <PixelBadge className="!bg-[var(--px-white)] !text-[var(--px-black)] !border-[var(--px-outline)] flex items-center gap-2">
                <Stickers.Star size={12} /> New: Agent Identity
              </PixelBadge>
            </div>

            <h1 className="text-5xl md:text-7xl font-black leading-none tracking-tighter font-pixel text-[var(--px-black)]">
              PAYMENT & <br />
              IDENTITY FOR <br />
              <span className="bg-[var(--px-black)] text-[var(--px-white)] px-2 inline-block transform -rotate-1 hover:rotate-0 transition-transform">
                AI AGENTS
              </span>
            </h1>

            <p className="text-xl font-medium max-w-xl leading-relaxed border-l-4 border-[var(--px-outline)] pl-6 text-[var(--px-black)]">
              AutonomyX provides the infrastructure for autonomous agents:
              <span className="font-bold bg-[var(--px-soft)] px-1 mx-1">micro-payments</span>,
              <span className="font-bold bg-[var(--px-soft)] px-1 mx-1">on-chain identity</span>, and
              <span className="font-bold bg-[var(--px-soft)] px-1 mx-1">enterprise control</span>.
            </p>

            <div className="flex gap-4 flex-wrap mt-2">
              <Link href="/console">
                <PixelButton className="text-lg px-8 py-4 animate-glitch">
                  START BUILDING <Stickers.ArrowRight className="inline ml-2" size={16} />
                </PixelButton>
              </Link>
              <Link href="/marketplace">
                <PixelButton variant="secondary" className="text-lg px-8 py-4">
                  EXPLORE AGENTS
                </PixelButton>
              </Link>
            </div>

            <div className="flex items-center gap-4 text-sm font-bold uppercase tracking-wide text-[var(--px-black)]">
              <span className="flex items-center gap-2">
                <div className="w-3 h-3 bg-green-500 border border-[var(--px-outline)] animate-pulse"></div>
                Live on Story Testnet
              </span>
              <span className="text-neutral-400">|</span>
              <span>Audit Ready</span>
            </div>
          </div>

          <div className="relative">
            {/* Glitch shadow effect */}
            <div className="absolute inset-0 translate-x-4 translate-y-4 bg-[var(--px-black)] opacity-20 hidden md:block pointer-events-none" />

            <PixelCard className="p-6 bg-[var(--px-white)] relative z-10 !border-2">
              <div className="flex items-center justify-between mb-8 border-b-2 border-[var(--px-outline)] pb-4">
                <div className="font-black text-xl uppercase flex items-center gap-2">
                  <Stickers.Loading size={20} />
                  Agent Call Flow
                </div>
                <PixelBadge className="!bg-green-500 !text-white !border-[var(--px-outline)]">LIVE DEMO</PixelBadge>
              </div>

              <div className="space-y-6 font-mono text-sm text-[var(--px-black)]">
                <div className="flex items-start gap-4">
                  <div className="w-8 h-8 bg-[var(--px-black)] text-[var(--px-white)] flex items-center justify-center font-bold text-lg shrink-0">
                    1
                  </div>
                  <div className="flex-1">
                    <div className="font-bold uppercase mb-1">Request</div>
                    <div className="bg-[var(--px-soft)] p-2 border border-[var(--px-outline)]">POST /api/v1/invoke</div>
                  </div>
                </div>

                <div className="flex justify-center">
                  <Stickers.ArrowRight className="transform rotate-90" />
                </div>

                <div className="flex items-start gap-4">
                  <div className="w-8 h-8 bg-[var(--px-black)] text-[var(--px-white)] flex items-center justify-center font-bold text-lg shrink-0">
                    2
                  </div>
                  <div className="flex-1">
                    <div className="font-bold uppercase mb-1">Payment Required (402)</div>
                    <div className="bg-yellow-100 text-black p-2 border border-[var(--px-outline)] flex justify-between items-center">
                      <span>Client pays 0.10 USDC</span>
                      <Stickers.Star size={16} />
                    </div>
                  </div>
                </div>

                <div className="flex justify-center">
                  <Stickers.ArrowRight className="transform rotate-90" />
                </div>

                <div className="flex items-start gap-4">
                  <div className="w-8 h-8 bg-[var(--px-black)] text-[var(--px-white)] flex items-center justify-center font-bold text-lg shrink-0">
                    3
                  </div>
                  <div className="flex-1">
                    <div className="font-bold uppercase mb-1">Success (200)</div>
                    <div className="bg-green-100 text-black p-2 border border-[var(--px-outline)]">
                      Agent executes task
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-8 grid grid-cols-3 gap-4">
                {heroItems.map(item => (
                  <div key={item.title} className="text-center text-[var(--px-black)]">
                    <div className="font-bold text-xs uppercase mb-1">{item.title}</div>
                    <div className="h-1 w-8 bg-[var(--px-black)] mx-auto mb-2"></div>
                  </div>
                ))}
              </div>
            </PixelCard>
          </div>
        </div>
      </section>

      <section id="product" className="section-max px-6 py-24 border-b-2 border-[var(--px-outline)] relative z-10 bg-[var(--px-white)]">
        <div className="flex flex-col gap-6 mb-16 text-center items-center text-[var(--px-black)]">
          <PixelBadge className="scale-125">FEATURES</PixelBadge>
          <h2 className="text-4xl md:text-6xl font-black uppercase tracking-tighter font-pixel">
            Three things, <br /> one integration.
          </h2>
          <p className="text-xl max-w-2xl font-medium">
            Everything you need to monetize and control your AI agents in one unified platform.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          {scenarios.map(s => (
            <div key={s.title} className="h-full">
              <PixelCard className="p-8 h-full flex flex-col hover-lift text-[var(--px-black)]">
                <div className="mb-6">{s.icon}</div>
                <div className="text-2xl font-black uppercase mb-4">{s.title}</div>
                <p className="text-lg mb-8 leading-relaxed flex-1">{s.desc}</p>
                <div className="mt-auto pt-6 border-t-2 border-[var(--px-outline)] border-dashed">
                  <span className="font-mono text-sm font-bold bg-[var(--px-soft)] px-2 py-1 inline-block transform rotate-1">
                    {s.price}
                  </span>
                </div>
              </PixelCard>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-[var(--px-black)] text-[var(--px-white)] py-24 border-b-2 border-[var(--px-outline)] relative overflow-hidden">
        {/* Grid pattern overlay */}
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "linear-gradient(#333 1px, transparent 1px), linear-gradient(90deg, #333 1px, transparent 1px)",
            backgroundSize: "40px 40px",
          }}
        ></div>

        <div className="section-max px-6 relative z-10">
          <div className="grid md:grid-cols-2 gap-16 items-center">
            <div>
              <PixelBadge className="bg-[var(--px-white)] text-[var(--px-black)] border-[var(--px-white)] mb-8">
                HOW IT WORKS
              </PixelBadge>
              <h3 className="text-4xl md:text-5xl font-black uppercase mb-8 font-pixel">402 Payment Flow</h3>
              <p className="text-xl text-neutral-300 mb-12 leading-relaxed font-mono">
                Supports wallet or backend-initiated payments. After success we resume the call and write
                caller/agent/amount/txHash on-chain.
              </p>

              <div className="space-y-6">
                {steps.map((step, i) => (
                  <div
                    key={step}
                    className="flex items-center gap-6 group p-4 border border-transparent hover:border-[var(--px-white)] hover:bg-neutral-900 transition-colors cursor-default"
                  >
                    <div className="w-10 h-10 bg-[var(--px-white)] text-[var(--px-black)] flex items-center justify-center text-lg font-black shrink-0">
                      {i + 1}
                    </div>
                    <span className="text-xl font-bold">{step}</span>
                  </div>
                ))}
              </div>

              <div className="mt-12">
                <Link href="/marketplace">
                  <PixelButton variant="secondary" className="text-lg w-full md:w-auto">
                    TRY PAYMENT DEMO
                  </PixelButton>
                </Link>
              </div>
            </div>

            <div className="relative">
              <div className="absolute inset-0 bg-[var(--px-white)] transform translate-x-2 translate-y-2 border-2 border-[var(--px-white)] opacity-10"></div>
              <PixelCard className="p-8 bg-[#111] border-[var(--px-white)] text-white font-mono text-sm shadow-none !border-2">
                <div className="flex justify-between items-center mb-6 border-b border-neutral-800 pb-4">
                  <div className="flex gap-2">
                    <div className="w-3 h-3 bg-red-500 border border-white" />
                    <div className="w-3 h-3 bg-yellow-500 border border-white" />
                    <div className="w-3 h-3 bg-green-500 border border-white" />
                  </div>
                  <div className="uppercase text-xs font-bold text-neutral-500">Terminal</div>
                </div>

                <div className="space-y-2">
                  <div className="flex gap-2">
                    <span className="text-purple-400">❯</span>
                    <span className="text-white">POST /api/v1/invoke</span>
                  </div>
                  <div className="text-yellow-400">HTTP/1.1 402 Payment Required</div>
                </div>

                <div className="my-6 p-4 bg-neutral-900 border border-neutral-700 relative">
                  <div className="absolute -top-3 left-4 bg-neutral-900 px-2 text-xs text-neutral-400">PAYLOAD</div>
                  <pre className="text-xs leading-relaxed text-neutral-300">
                    {`{
  "paymentSession": {
    "id": "psess_abc123",
    "price": "0.25",
    "tokenAddress": "0xUSDC...",
    "paymentTargetAddress": "0xVault...",
    "chainId": 8453
  }
}`}
                  </pre>
                </div>

                <div className="mt-8 pt-6 border-t border-neutral-800">
                  <div className="flex justify-between items-center mb-4">
                    <span className="text-xs uppercase text-neutral-500">Interactive Demo</span>
                    {demoPaid ? (
                      <span className="text-green-500 flex items-center gap-2">
                        <Stickers.Check size={16} /> PAID
                      </span>
                    ) : (
                      <span className="text-yellow-500 flex items-center gap-2 animate-pulse">
                        <div className="w-2 h-2 bg-yellow-500 rounded-full" /> WAITING
                      </span>
                    )}
                  </div>
                  <PaymentRequired session={demoSession} onPaid={hash => setDemoPaid(hash)} />
                </div>
              </PixelCard>
            </div>
          </div>
        </div>
      </section>

      <section className="section-max px-6 py-32 text-center">
        <div className="border-4 border-[var(--px-outline)] p-12 md:p-20 bg-[var(--px-soft)] relative overflow-hidden text-[var(--px-black)]">
          <div className="absolute -right-10 -top-10 transform rotate-12 opacity-10">
            <Stickers.Star size={200} />
          </div>

          <h3 className="text-4xl md:text-6xl font-black uppercase mb-6 relative z-10 font-pixel">
            Ready to monetize?
          </h3>
          <p className="text-2xl font-bold mb-12 max-w-3xl mx-auto relative z-10">
            Join the first marketplace for autonomous agents with built-in payments and identity.
          </p>

          <div className="flex flex-col md:flex-row gap-6 justify-center relative z-10">
            <Link href="/console">
              <PixelButton className="text-xl px-12 py-5 shadow-[8px_8px_0px_0px_var(--px-outline)] hover:translate-y-1 hover:shadow-[4px_4px_0px_0px_var(--px-outline)] transition-all">
                CREATE AGENT
              </PixelButton>
            </Link>
            <Link href="/marketplace">
              <PixelButton
                variant="secondary"
                className="text-xl px-12 py-5 shadow-[8px_8px_0px_0px_var(--px-outline)] hover:translate-y-1 hover:shadow-[4px_4px_0px_0px_var(--px-outline)] transition-all"
              >
                MARKETPLACE
              </PixelButton>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
