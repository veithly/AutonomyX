# AutonomyX — AI Agent 的支付与身份层

<div align="center">
  <img src="packages/nextjs/public/ax-logo.svg" alt="AutonomyX Logo" width="120" />
  <p><strong>给任何 Agent 装上收银台 + 身份 + 可验证履历，5 分钟上线</strong></p>
  <p>Stripe for AI Agents + Agent LinkedIn on-chain，基于 x402 微支付与 ERC-8004 身份/收据，优先跑在 Monad 并行 EVM。</p>
  <a href="#快速开始">快速开始</a> • <a href="#架构与组件">架构</a> • <a href="#核心特性">核心特性</a> • <a href="#api-摘要">API</a>
</div>

---

## 我们解决什么
- Agent 会执行任务，但没有标准的“收银台 + 身份 + 可验证票据”。
- 跨境/小额支付体验差，链下账单不可审计；不同平台的 Agent 无法互信、也难互相付费。
- x402 与 ERC‑8004 刚起步，行业缺少 “Stripe for AI Agents”。AutonomyX 用标准协议 + 控制台 + 市场把这块补上。

---

## 核心特性
- **x402 原生支付闭环**：HTTP 402 协商，付款后自动重试，支持按次/阶梯计价。
- **ERC‑8004 身份/收据**：每个 Agent 铸 Identity NFT，每次付费调用写链 InteractionReceipt（caller、agentId、amount、paymentTxHash），信誉可迁移。
- **Monad**：并行 EVM，高 TPS、低 gas、亚秒确认；示例代币 tUSD；可用 `DISABLE_ONCHAIN=true` 走链下演示。
- **控制台**：钱包签名登录（AuthGate），自动创建 Org，定价、预算、提现、分析、CSV 导出、Webhook。
- **Debugger**：JSON 调用→402 支付引导→自动重试，展示延迟与 txHash，支持重放与 cURL 复制。
- **Marketplace**：搜索/筛选/排序（价格/评分/收入/成功率），详情含示例 I/O、链上信息、最近收据，一键试用完整 402 流程。
- **FinOps**：平台费率 `PLATFORM_FEE_BPS`，提现状态机 REQUESTED→PROCESSING→SENT/FAILED/CANCELED；预算与黑名单；异常检测。
- **可观测性**：`/api/v1/invocations` 公开 paymentTxHash / receiptTxHash / requestPayload；健康检查 `/api/healthz`。

---

## 架构与组件

```mermaid
flowchart LR
    Caller[调用方/上游 Agent] -->|POST /agent/:id/invoke| GW[Invoke Gateway]
    GW -->|402: price/token/chainId/sessionId/paymentTarget| Caller
    Caller -->|链上支付：Monad / tUSD| MONAD[(Monad EVM)]
    MONAD -->|txHash 事件| WATCH[Payment Watcher]
    WATCH --> GW
    GW --> AG[Agent Endpoint / 托管运行时]
    AG --> GW
    GW -->|结果| Caller
    GW --> REC[ERC-8004 Receipt Writer]
    REC --> MONAD
    MONAD --> PG[(PostgreSQL)]
    GW --> OBS[/Invocations API & Console/]
```

### 数据
- 主库：**PostgreSQL**，通过 Prisma。
- 链上：ERC-8004 Identity + InteractionReceipt（Monad）；链下降级模式可开 `DISABLE_ONCHAIN=true`。

### 包
- `packages/nextjs`：控制台、市场、调用网关（Next.js App Router，RainbowKit/Wagmi，Viem，Prisma）。
- `packages/hardhat`：合约（Identity/Receipt），本地链。
- `doc/`：PRD、设计、API、TODO。

---

## x402 支付序列

```mermaid
sequenceDiagram
    participant Caller
    participant Gateway
    participant Wallet
    participant Monad
    participant Agent
    Caller->>Gateway: POST /agent/:id/invoke
    Gateway-->>Caller: 402 {price, token, chainId, sessionId, paymentTarget}
    Caller->>Wallet: 发起支付
    Wallet->>Monad: 转账 price → paymentTarget (含 sessionId)
    Monad-->>Gateway: txHash 被监听
    Gateway->>Agent: 转发原始调用
    Agent-->>Gateway: 返回结果
    Gateway-->>Caller: 结果 + paymentTxHash/receiptTxHash
    Gateway->>Monad: 写 ERC-8004 InteractionReceipt
```

---

## 快速开始

### 依赖
- Node ≥ 20.18.3
- Yarn v1 或 v2+
- Git
- 本地 PostgreSQL（设置 `DATABASE_URL`）

### 安装
```bash
yarn install
```

### 生成 Prisma Client
```bash
cd packages/nextjs
npx prisma generate
```

### 本地链（Hardhat 31337）
```bash
cd packages/hardhat
yarn chain
```

### 启动控制台
```bash
cd packages/nextjs
yarn dev
```

### 环境变量提示
- `DISABLE_ONCHAIN=true` 可跳过链上写入。
- `PLATFORM_FEE_BPS` 设置平台抽成。
- Auth：钱包签名登录 + `/auth/refresh`，使用 httpOnly cookies (`ax_token`, `ax_refresh`)。

---

## API 摘要
- `POST /agent/:id/invoke`：统一入口，未支付时返回 402。
- `GET /api/v1/invocations`：最近调用，含 `paymentTxHash`、`receiptTxHash`、`requestPayload`。
- `GET /api/healthz`：DB/RPC/OPENAI 健康检查。
- Webhook：`payment_paid`、`invoke_succeeded`、`invoke_failed`、`budget_exceeded`。
- 鉴权：Bearer 或 `ax_token` cookie；钱包签名登录通过 AuthGate。

详见 `doc/API.md`。

---

## Marketplace / Console 亮点
- 搜索/筛选/排序：价格、Token、分类、评分、收入、成功率。
- 详情：示例输入输出、定价、链上信息、最近收据，一键试用完整 402 流程。
- Debugger：JSON 编辑、支付引导、自动重试、延迟与 tx 展示、cURL 复制。
- 分析与运营：Calls/Revenue/Success Rate/P99；CSV 导出；预算与黑名单；提现状态机。

---

## 安全与运维
- 私钥不入仓，可选 HSM 托管；多实例友好；RPC 备份。
- 预算与黑名单；异常检测（失败率、收入异常）；健康检查。

---

## 路线图（快照）
- **V0.5**：Monad 测试网，Identity + Receipt 简版，x402 闭环，示例 Agent。
- **V1.0**：控制台创建/定价、Dashboard、Marketplace、提现（测试网）。
- **V1.5**：多链/多 Token、信誉加权、Admin 风控。
- **V2.0**：白标/私有部署、合规审计、深度 SDK 集成。

---

## 贡献
欢迎 PR。支付/身份相关改动请附本地 E2E 结果。参考 `CONTRIBUTING.md` 与 `AGENT.md`。

---

## 许可
MIT，见 `LICENCE`。

---
