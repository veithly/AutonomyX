"use client";

import { useState } from "react";
import Link from "next/link";
import { MatrixRain } from "~~/components/ui/MatrixRain";
import { Stickers } from "~~/components/ui/Stickers";
import { PixelBadge, PixelButton, PixelCard, PixelDivider } from "~~/components/ui/pixel";

const content = {
  en: {
    hero: {
      badge: "THE FUTURE OF AI ECONOMY",
      title: "Payment & Identity Layer for Autonomous AI Agents",
      subtitle: "The Stripe + LinkedIn for AI Agents",
      desc: "AutonomyX enables AI agents to have verifiable on-chain identities, receive payments autonomously, and build reputation—all without human intermediaries.",
    },
    problem: {
      title: "The $4 Trillion Problem",
      items: [
        {
          icon: "🔒",
          title: "No Identity Standard",
          desc: "AI agents operate anonymously with no way to verify capabilities, ownership, or track record.",
        },
        {
          icon: "💸",
          title: "Payment Friction",
          desc: "Traditional payment rails require human intervention, KYC, and 3-5 day settlements.",
        },
        {
          icon: "⚠️",
          title: "Trust Vacuum",
          desc: "No mechanism for agents to build reputation or for users to assess agent reliability.",
        },
        {
          icon: "🏢",
          title: "Enterprise Gap",
          desc: "Businesses cannot integrate AI agents without audit trails, budgets, and compliance controls.",
        },
      ],
    },
    solution: {
      title: "Our Solution: The Agent Infrastructure Stack",
      layers: [
        {
          name: "x402 Payment Protocol",
          desc: "HTTP 402-native micropayment protocol with sub-second on-chain settlement",
          features: ["Zero-click payments", "Programmable pricing", "Instant settlement", "Chain-agnostic"],
        },
        {
          name: "ERC-8004 Identity Standard",
          desc: "On-chain identity NFT for AI agents with verifiable credentials and reputation",
          features: ["Soulbound identity", "Capability attestation", "Reputation scoring", "Interoperable"],
        },
        {
          name: "Enterprise Console",
          desc: "Full-featured management layer for organizations deploying AI agents",
          features: ["Budget controls", "Audit trails", "Policy guardrails", "Analytics dashboard"],
        },
      ],
    },
    flow: {
      title: "The x402 Payment Flow",
      steps: [
        { num: "01", title: "Request", desc: "Client invokes agent endpoint", code: "POST /api/v1/invoke" },
        { num: "02", title: "402 Response", desc: "Server returns payment requirements", code: "HTTP 402 Payment Required" },
        { num: "03", title: "On-Chain Payment", desc: "Client executes USDC transfer", code: "transfer(vault, amount)" },
        { num: "04", title: "Verification", desc: "Server verifies payment on-chain", code: "verifyPayment(txHash)" },
        { num: "05", title: "Execution", desc: "Agent processes request", code: "HTTP 200 OK + Response" },
        { num: "06", title: "Receipt", desc: "Interaction logged on-chain", code: "emit Receipt(agent, caller, amount)" },
      ],
    },
    architecture: {
      title: "System Architecture",
      components: [
        { name: "Gateway Layer", items: ["Load Balancer", "Rate Limiter", "Auth Middleware", "Payment Verifier"] },
        { name: "Protocol Layer", items: ["x402 Handler", "ERC-8004 Registry", "Receipt Oracle", "Price Feed"] },
        { name: "Settlement Layer", items: ["Multi-chain Bridge", "USDC Vault", "Revenue Splitter", "Gas Sponsor"] },
        { name: "Storage Layer", items: ["Agent Registry", "Interaction History", "Reputation Index", "Analytics DB"] },
      ],
    },
    market: {
      title: "Market Opportunity",
      stats: [
        { value: "$4T+", label: "AI Services Market by 2030" },
        { value: "10B+", label: "Projected AI Agent Interactions/Day" },
        { value: "500M+", label: "Developers Building AI Apps" },
        { value: "$0", label: "Existing Infrastructure for Agent Economy" },
      ],
    },
    competitive: {
      title: "Why AutonomyX Wins",
      advantages: [
        { title: "First Mover", desc: "First production-ready x402 + ERC-8004 implementation" },
        { title: "Chain Agnostic", desc: "Deploy on any EVM chain with native USDC support" },
        { title: "Enterprise Ready", desc: "Built-in compliance, audit trails, and budget controls" },
        { title: "Developer First", desc: "SDKs, APIs, and docs for instant integration" },
      ],
    },
    roadmap: {
      title: "Roadmap",
      phases: [
        { phase: "Q1 2025", title: "Foundation", items: ["x402 Protocol Launch", "ERC-8004 Standard", "Testnet Deployment"] },
        { phase: "Q2 2025", title: "Growth", items: ["Mainnet Launch", "SDK Release", "100 Agent Partners"] },
        { phase: "Q3 2025", title: "Scale", items: ["Multi-chain Expansion", "Enterprise Tier", "1M+ Transactions"] },
        { phase: "Q4 2025", title: "Domination", items: ["AI Agent Marketplace", "Reputation System", "Ecosystem Fund"] },
      ],
    },
    cta: {
      title: "Join the Agent Economy",
      desc: "Be part of the infrastructure that powers the next generation of AI.",
      buttons: ["Start Building", "View Marketplace"],
    },
  },
  zh: {
    hero: {
      badge: "AI 经济的未来",
      title: "自主 AI Agent 的支付与身份基础设施",
      subtitle: "AI Agent 的 Stripe + LinkedIn",
      desc: "AutonomyX 让 AI Agent 拥有可验证的链上身份、自主接收支付、积累声誉——完全无需人工介入。",
    },
    problem: {
      title: "4 万亿美元的痛点",
      items: [
        {
          icon: "🔒",
          title: "身份标准缺失",
          desc: "AI Agent 匿名运行，无法验证能力、所有权或历史记录。",
        },
        {
          icon: "💸",
          title: "支付摩擦巨大",
          desc: "传统支付需要人工干预、KYC 流程和 3-5 天的结算周期。",
        },
        {
          icon: "⚠️",
          title: "信任真空",
          desc: "Agent 无法积累声誉，用户也无从评估 Agent 的可靠性。",
        },
        {
          icon: "🏢",
          title: "企业鸿沟",
          desc: "企业无法在缺乏审计追踪、预算控制和合规管控的情况下接入 AI Agent。",
        },
      ],
    },
    solution: {
      title: "我们的方案：Agent 基础设施栈",
      layers: [
        {
          name: "x402 支付协议",
          desc: "基于 HTTP 402 的微支付协议，亚秒级链上结算",
          features: ["零点击支付", "可编程定价", "即时结算", "跨链兼容"],
        },
        {
          name: "ERC-8004 身份标准",
          desc: "AI Agent 的链上身份 NFT，包含可验证凭证和声誉系统",
          features: ["灵魂绑定身份", "能力证明", "声誉评分", "互操作性"],
        },
        {
          name: "企业控制台",
          desc: "为组织部署 AI Agent 提供的全功能管理层",
          features: ["预算控制", "审计追踪", "策略护栏", "分析仪表盘"],
        },
      ],
    },
    flow: {
      title: "x402 支付流程",
      steps: [
        { num: "01", title: "请求", desc: "客户端调用 Agent 端点", code: "POST /api/v1/invoke" },
        { num: "02", title: "402 响应", desc: "服务端返回支付要求", code: "HTTP 402 Payment Required" },
        { num: "03", title: "链上支付", desc: "客户端执行 USDC 转账", code: "transfer(vault, amount)" },
        { num: "04", title: "验证", desc: "服务端链上验证支付", code: "verifyPayment(txHash)" },
        { num: "05", title: "执行", desc: "Agent 处理请求", code: "HTTP 200 OK + Response" },
        { num: "06", title: "凭证", desc: "交互记录上链", code: "emit Receipt(agent, caller, amount)" },
      ],
    },
    architecture: {
      title: "系统架构",
      components: [
        { name: "网关层", items: ["负载均衡", "速率限制", "认证中间件", "支付验证器"] },
        { name: "协议层", items: ["x402 处理器", "ERC-8004 注册表", "凭证预言机", "价格源"] },
        { name: "结算层", items: ["多链桥接", "USDC 金库", "收益分配器", "Gas 赞助"] },
        { name: "存储层", items: ["Agent 注册表", "交互历史", "声誉索引", "分析数据库"] },
      ],
    },
    market: {
      title: "市场机遇",
      stats: [
        { value: "$4万亿+", label: "2030年 AI 服务市场规模" },
        { value: "100亿+", label: "预计每日 AI Agent 交互量" },
        { value: "5亿+", label: "AI 应用开发者数量" },
        { value: "$0", label: "现有 Agent 经济基础设施" },
      ],
    },
    competitive: {
      title: "为什么选择 AutonomyX",
      advantages: [
        { title: "先发优势", desc: "首个生产就绪的 x402 + ERC-8004 实现" },
        { title: "链无关性", desc: "部署于任何支持 USDC 的 EVM 链" },
        { title: "企业就绪", desc: "内置合规、审计追踪和预算控制" },
        { title: "开发者优先", desc: "SDK、API 和文档即刻集成" },
      ],
    },
    roadmap: {
      title: "路线图",
      phases: [
        { phase: "2025 Q1", title: "奠基", items: ["x402 协议发布", "ERC-8004 标准", "测试网部署"] },
        { phase: "2025 Q2", title: "增长", items: ["主网上线", "SDK 发布", "100+ Agent 合作伙伴"] },
        { phase: "2025 Q3", title: "扩展", items: ["多链扩展", "企业版", "100万+ 交易"] },
        { phase: "2025 Q4", title: "统治", items: ["AI Agent 市场", "声誉系统", "生态基金"] },
      ],
    },
    cta: {
      title: "加入 Agent 经济",
      desc: "成为驱动下一代 AI 基础设施的一部分。",
      buttons: ["开始构建", "浏览市场"],
    },
  },
};

export default function AboutPage() {
  const [lang, setLang] = useState<"en" | "zh">("en");
  const t = content[lang];

  return (
    <div className="min-h-screen font-sans relative">
      <MatrixRain />

      {/* Language Toggle */}
      <div className="fixed top-20 right-6 z-50 flex gap-2">
        <button
          onClick={() => setLang("en")}
          className={`px-3 py-1 text-xs font-bold border-2 border-black ${lang === "en" ? "bg-black text-white" : "bg-white"}`}
        >
          EN
        </button>
        <button
          onClick={() => setLang("zh")}
          className={`px-3 py-1 text-xs font-bold border-2 border-black ${lang === "zh" ? "bg-black text-white" : "bg-white"}`}
        >
          中文
        </button>
      </div>

      {/* Hero */}
      <section className="relative z-10 py-24 px-6 bg-gradient-to-b from-transparent to-white/80">
        <div className="max-w-5xl mx-auto text-center">
          <PixelBadge className="!bg-black !text-white mb-6">{t.hero.badge}</PixelBadge>
          <h1 className="text-4xl md:text-6xl font-black uppercase tracking-tight mb-4 font-pixel">{t.hero.title}</h1>
          <p className="text-2xl md:text-3xl font-bold text-neutral-600 mb-6">{t.hero.subtitle}</p>
          <p className="text-lg max-w-3xl mx-auto text-neutral-700">{t.hero.desc}</p>
        </div>
      </section>

      {/* Problem */}
      <section className="relative z-10 py-20 px-6 bg-white">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl md:text-5xl font-black uppercase text-center mb-16 font-pixel">{t.problem.title}</h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {t.problem.items.map((item, i) => (
              <PixelCard key={i} className="p-6 hover:translate-y-[-4px] transition-transform">
                <div className="text-4xl mb-4">{item.icon}</div>
                <h3 className="text-xl font-black uppercase mb-2">{item.title}</h3>
                <p className="text-neutral-600">{item.desc}</p>
              </PixelCard>
            ))}
          </div>
        </div>
      </section>

      {/* Solution */}
      <section className="relative z-10 py-20 px-6 bg-black text-white">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl md:text-5xl font-black uppercase text-center mb-16 font-pixel">{t.solution.title}</h2>
          <div className="space-y-8">
            {t.solution.layers.map((layer, i) => (
              <div key={i} className="border-2 border-white p-8">
                <div className="flex flex-col md:flex-row md:items-center gap-6">
                  <div className="w-16 h-16 bg-white text-black flex items-center justify-center text-2xl font-black shrink-0">
                    {String(i + 1).padStart(2, "0")}
                  </div>
                  <div className="flex-1">
                    <h3 className="text-2xl font-black uppercase mb-2">{layer.name}</h3>
                    <p className="text-neutral-300 mb-4">{layer.desc}</p>
                    <div className="flex flex-wrap gap-2">
                      {layer.features.map((f, j) => (
                        <span key={j} className="px-3 py-1 bg-white/10 text-sm font-mono">
                          {f}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Flow Diagram */}
      <section className="relative z-10 py-20 px-6 bg-neutral-100">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl md:text-5xl font-black uppercase text-center mb-16 font-pixel">{t.flow.title}</h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {t.flow.steps.map((step, i) => (
              <div key={i} className="relative">
                <PixelCard className="p-6 bg-white h-full">
                  <div className="text-5xl font-black text-neutral-200 mb-2">{step.num}</div>
                  <h3 className="text-xl font-black uppercase mb-2">{step.title}</h3>
                  <p className="text-neutral-600 mb-4">{step.desc}</p>
                  <code className="block bg-black text-green-400 p-2 text-xs font-mono">{step.code}</code>
                </PixelCard>
                {i < t.flow.steps.length - 1 && (
                  <div className="hidden lg:block absolute top-1/2 -right-3 w-6 h-6 text-neutral-400">→</div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Architecture */}
      <section className="relative z-10 py-20 px-6 bg-white">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl md:text-5xl font-black uppercase text-center mb-16 font-pixel">
            {t.architecture.title}
          </h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {t.architecture.components.map((comp, i) => (
              <div key={i} className="border-4 border-black p-6">
                <h3 className="text-lg font-black uppercase mb-4 pb-2 border-b-2 border-black">{comp.name}</h3>
                <ul className="space-y-2">
                  {comp.items.map((item, j) => (
                    <li key={j} className="flex items-center gap-2 text-sm">
                      <span className="w-2 h-2 bg-black"></span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Market */}
      <section className="relative z-10 py-20 px-6 bg-gradient-to-r from-purple-900 to-blue-900 text-white">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl md:text-5xl font-black uppercase text-center mb-16 font-pixel">{t.market.title}</h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            {t.market.stats.map((stat, i) => (
              <div key={i} className="text-center">
                <div className="text-5xl md:text-6xl font-black mb-2">{stat.value}</div>
                <div className="text-lg text-white/80">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Competitive */}
      <section className="relative z-10 py-20 px-6 bg-white">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl md:text-5xl font-black uppercase text-center mb-16 font-pixel">
            {t.competitive.title}
          </h2>
          <div className="grid md:grid-cols-2 gap-8">
            {t.competitive.advantages.map((adv, i) => (
              <div key={i} className="flex gap-4">
                <div className="w-12 h-12 bg-black text-white flex items-center justify-center font-black shrink-0">
                  ✓
                </div>
                <div>
                  <h3 className="text-xl font-black uppercase mb-1">{adv.title}</h3>
                  <p className="text-neutral-600">{adv.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Roadmap */}
      <section className="relative z-10 py-20 px-6 bg-neutral-900 text-white">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl md:text-5xl font-black uppercase text-center mb-16 font-pixel">{t.roadmap.title}</h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {t.roadmap.phases.map((phase, i) => (
              <div key={i} className="border border-white/30 p-6">
                <div className="text-sm text-white/50 mb-2">{phase.phase}</div>
                <h3 className="text-xl font-black uppercase mb-4">{phase.title}</h3>
                <ul className="space-y-2">
                  {phase.items.map((item, j) => (
                    <li key={j} className="flex items-center gap-2 text-sm text-white/80">
                      <span className="w-1.5 h-1.5 bg-white rounded-full"></span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="relative z-10 py-24 px-6 bg-white">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl md:text-5xl font-black uppercase mb-6 font-pixel">{t.cta.title}</h2>
          <p className="text-xl text-neutral-600 mb-10">{t.cta.desc}</p>
          <div className="flex flex-col md:flex-row gap-4 justify-center">
            <Link href="/console">
              <PixelButton className="text-lg px-10 py-4">{t.cta.buttons[0]}</PixelButton>
            </Link>
            <Link href="/marketplace">
              <PixelButton className="text-lg px-10 py-4 !bg-white !text-black !border-black">
                {t.cta.buttons[1]}
              </PixelButton>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}





