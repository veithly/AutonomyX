export interface User {
  id: string;
  email?: string;
  walletAddress?: string;
  createdAt: string;
}

export type OrgRole = "OWNER" | "ADMIN" | "DEVELOPER" | "VIEWER";

export interface Organization {
  id: string;
  name: string;
  createdAt: string;
}

export interface Membership {
  id: string;
  orgId: string;
  userId: string;
  role: OrgRole;
  createdAt: string;
}

export type AgentStatus = "DRAFT" | "CREATING" | "ACTIVE" | "PAUSED" | "REVIEWING" | "REJECTED";
export type AgentEndpointType = "HTTP" | "MANAGED";
export type AgentAuthType = "NONE" | "API_KEY" | "BEARER_TOKEN";

export interface Agent {
  id: string;
  orgId: string;
  name: string;
  description: string;
  logoUrl?: string;
  category?: string;
  status: AgentStatus;
  endpointType: AgentEndpointType;
  endpointUrl?: string;
  endpointAuthType?: AgentAuthType;
  endpointAuthConfig?: any;
  identityChainId?: number;
  identityContract?: string;
  identityTokenId?: string;
  identityVerified?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AgentPricing {
  id: string;
  agentId: string;
  chainId: number;
  tokenAddress: string;
  tokenSymbol?: string;
  decimals?: number;
  pricePerCall: string;
  freeCalls: number;
  tierInfo?: any;
  createdAt: string;
  updatedAt: string;
}

export interface AgentStats {
  agentId: string;
  totalCalls: number;
  totalRevenue: string;
  calls7d: number;
  revenue7d: string;
  successRate: number;
}

export interface AgentWithMeta {
  agent: Agent;
  pricing?: AgentPricing;
  stats?: AgentStats;
  owner?: { orgName?: string };
  score?: number;
  ratingAvg?: number;
  ratingCount?: number;
  identityVerified?: boolean;
}

export type InvocationStatus = "PENDING" | "RUNNING" | "SUCCESS" | "FAILED";

export interface Invocation {
  id: string;
  agentId: string;
  agentName?: string;
  identityTokenId?: string;
  identityContract?: string;
  callerType: "USER" | "ORG" | "AGENT";
  callerRef: string;
  sessionId?: string;
  requestPayload?: any;
  requestHash?: string;
  price?: string;
  decimals?: number;
  paymentTxHash?: string;
  receiptTxHash?: string;
  receiptId?: string;
  chainId?: number;
  tokenAddress?: string;
  status: InvocationStatus;
  startedAt: string;
  finishedAt?: string;
  latencyMs?: number;
  errorCode?: string;
}

export type PaymentSessionStatus = "PENDING" | "PAID" | "EXPIRED";
export interface PaymentSession {
  id: string;
  agentId: string;
  callerType: "USER" | "ORG" | "AGENT";
  callerRef: string;
  chainId: number;
  tokenAddress: string;
  tokenSymbol?: string;
  decimals?: number;
  price: string;
  paymentTargetAddress: string;
  status: PaymentSessionStatus;
  paymentTxHash?: string;
  createdAt: string;
  expiresAt: string;
}

export interface InvocationOutput {
  code: number;
  invocation: Invocation;
  output?: any;
  billing?: {
    price: string;
    tokenAddress: string;
    chainId: number;
    onchainReceiptId?: string;
    onchainReceiptTxHash?: string;
  };
}

export interface Rating {
  id: string;
  agentId: string;
  invocationId?: string;
  callerRef: string;
  score: number;
  comment?: string;
  createdAt: string;
}

export interface PaymentRequiredResponse {
  code: 402;
  message: string;
  paymentSession: PaymentSession;
  paymentHint?: any;
}

export interface BalanceSummary {
  tokenAddress: string;
  availableAmount: string;
  pendingAmount: string;
}

export interface BillingSummary {
  orgId: string;
  balances: BalanceSummary[];
  metrics: {
    revenueThisMonth: string;
    revenueLastMonth: string;
    totalRevenue: string;
  };
}

export interface Payout {
  id: string;
  orgId: string;
  amount: string;
  tokenAddress: string;
  chainId: number;
  targetAddress: string;
  txHash?: string;
  status: "REQUESTED" | "PROCESSING" | "SENT" | "FAILED" | "CANCELED";
  createdAt: string;
  updatedAt: string;
}

export interface UsageRecord {
  id: string;
  invocationId: string;
  agentId: string;
  callerType: "USER" | "ORG" | "AGENT";
  callerRef: string;
  chainId: number;
  tokenAddress: string;
  amount: string;
  onchainReceiptId?: string;
  onchainReceiptTxHash?: string;
  createdAt: string;
}

export interface ApiError {
  error: {
    code: string;
    message: string;
    details?: any;
  };
}

export interface ApiKey {
  id: string;
  key: string;
  userId?: string;
  orgId?: string;
  status: "ACTIVE" | "DISABLED";
  scopes?: any;
  expiresAt?: string;
  createdAt: string;
}

export interface WebhookEndpoint {
  id: string;
  orgId: string;
  url: string;
  secret: string;
  events: any;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AnalyticsOverview {
  range: string;
  totalCalls: number;
  successRate: number;
  errorRate: number;
  p99LatencyMs: number | null;
  revenue: string;
  topAgents: { agentId: string; agentName: string; calls: number }[];
  errorBreakdown: { code: string | null; count: number }[];
}

export type ApiList<T> = { data?: T[]; total?: number } & Record<string, any>;
