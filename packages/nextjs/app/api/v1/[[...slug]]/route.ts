import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { v4 as uuid } from "uuid";
import { keccak256, stringToBytes, verifyMessage, zeroHash } from "viem";
import { signAccessToken, signRefreshToken } from "~~/src/lib/auth";
import { prisma } from "~~/src/lib/prisma";
import { invokeAgent as invokeManagedAgent } from "~~/src/services/agentInvoker";
import { onchainService } from "~~/src/services/onchain";

export const runtime = "nodejs";

const DISABLE_AUTH = (process.env.DISABLE_AUTH || "false").toLowerCase() === "true";
const ADMIN_USER_IDS = (process.env.ADMIN_USER_IDS || "")
  .split(",")
  .map(s => s.trim())
  .filter(Boolean);

function error(code: string, message: string, status = 400, details?: any) {
  return NextResponse.json({ error: { code, message, details } }, { status });
}

async function parseBody(req: NextRequest) {
  try {
    return await req.json();
  } catch {
    return {};
  }
}

function decimalFrom(value: string | number | Prisma.Decimal) {
  if (value instanceof Prisma.Decimal) return value;
  return new Prisma.Decimal(value.toString());
}

async function requireAuth(req: NextRequest) {
  if (DISABLE_AUTH) return { userId: "dev-user", orgId: req.headers.get("x-org-id") || undefined };
  const authHeader = req.headers.get("authorization");
  const cookieToken = req.cookies.get("ax_token")?.value;
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : cookieToken;
  if (!token) return null;
  try {
    const jwt = await import("jsonwebtoken");
    return jwt.verify(token, process.env.JWT_SECRET || "dev-secret") as { userId: string; orgId?: string };
  } catch {
    return null;
  }
}

async function requireApiKey(req: NextRequest) {
  const apiKey = req.headers.get("x-api-key");
  if (!apiKey) return null;
  const key = await prisma.apiKey.findUnique({ where: { key: apiKey } });
  if (!key || key.status !== "ACTIVE") return null;
  if (key.expiresAt && key.expiresAt < new Date()) return null;
  return { userId: key.userId || undefined, orgId: key.orgId || undefined, apiKeyId: key.id, scopes: key.scopes };
}

function withAuthCookies(payload: any, token: { accessToken: string; refreshToken?: string }) {
  const res = NextResponse.json(payload);
  res.cookies.set("ax_token", token.accessToken, {
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60,
    path: "/",
  });
  if (token.refreshToken) {
    res.cookies.set("ax_refresh", token.refreshToken, {
      httpOnly: true,
      sameSite: "lax",
      maxAge: 7 * 24 * 3600,
      path: "/",
    });
  }
  return res;
}

async function ensureBalance(ownerType: string, ownerId: string, tokenAddress: string) {
  let balance = await prisma.balance.findFirst({ where: { ownerType, ownerId, tokenAddress } });
  if (!balance) {
    balance = await prisma.balance.create({
      data: {
        ownerType,
        ownerId,
        tokenAddress,
        availableAmount: new Prisma.Decimal(0),
        pendingAmount: new Prisma.Decimal(0),
      },
    });
  }
  return balance;
}

// Ensure the user is attached to at least one organization. If none exist, create a default
// org and membership for the user (OWNER role).
async function provisionDefaultOrg(userId: string) {
  let user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    user = await prisma.user.create({ data: { id: userId } });
  }
  const seed = user?.walletAddress || user?.email || userId;
  const org = await prisma.organization.create({ data: { name: `Org-${seed.slice(0, 6)}` } });
  const membership = await prisma.membership.create({ data: { orgId: org.id, userId, role: "OWNER" } });
  return { org, membership };
}

// Resolve an org context for the user. If preferredOrgId is provided, we only return a membership
// when the user actually belongs to that org. When the user belongs to zero orgs, we auto-provision
// a default org so callers can proceed without a 403.
async function ensureOrgContext(userId: string, preferredOrgId?: string | null) {
  const orgId = preferredOrgId ?? undefined;

  if (orgId) {
    const membership = await prisma.membership.findFirst({ where: { orgId, userId } });
    if (membership) return { orgId, membership, autoProvisioned: false } as const;

    const hasAny = await prisma.membership.count({ where: { userId } });
    if (hasAny > 0) return { orgId, membership: null, autoProvisioned: false } as const;

    const provisioned = await provisionDefaultOrg(userId);
    return { orgId: provisioned.org.id, membership: provisioned.membership, autoProvisioned: true } as const;
  }

  const existing = await prisma.membership.findFirst({ where: { userId }, include: { org: true } });
  if (existing) return { orgId: existing.orgId, membership: existing, autoProvisioned: false } as const;

  const provisioned = await provisionDefaultOrg(userId);
  return { orgId: provisioned.org.id, membership: provisioned.membership, autoProvisioned: true } as const;
}

// Check whether the auth context is allowed to access an org (super-admin, scoped org, or member).
async function hasOrgAccess(auth: any, orgId: string) {
  if (!orgId) return false;
  if (isSuperAdmin(auth?.userId)) return true;
  if (auth?.orgId && auth.orgId === orgId) return true;
  if (auth?.userId) {
    const membership = await prisma.membership.findFirst({ where: { orgId, userId: auth.userId } });
    if (membership) return true;
  }
  return false;
}

function scopesAllow(scopes: any, required: string) {
  if (!scopes) return true;
  try {
    const list = Array.isArray(scopes) ? scopes : typeof scopes === "string" ? scopes.split(",") : [];
    return list.includes("*") || list.includes(required);
  } catch {
    return true;
  }
}

async function sendWebhooks(orgId: string, event: string, payload: any) {
  const endpoints = await prisma.webhookEndpoint.findMany({ where: { orgId, active: true } });
  if (!endpoints.length) return;
  const crypto = await import("crypto");
  await Promise.all(
    endpoints.map(async ep => {
      const body = JSON.stringify({ event, data: payload, sentAt: new Date().toISOString() });
      const signature = crypto.createHmac("sha256", ep.secret).update(body).digest("hex");
      try {
        await fetch(ep.url, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-webhook-signature": signature,
            "x-webhook-event": event,
          },
          body,
        });
      } catch {
        // swallow; best effort
      }
    }),
  );
}

const isSuperAdmin = (userId?: string | null) => !!(userId && ADMIN_USER_IDS.includes(userId));

async function deleteAgentCascade(agentId: string) {
  await prisma.$transaction(async tx => {
    await tx.usageRecord.deleteMany({ where: { agentId } });
    await tx.rating.deleteMany({ where: { agentId } });
    await tx.invocation.deleteMany({ where: { agentId } });
    await tx.paymentSession.deleteMany({ where: { agentId } });
    await tx.budgetPolicy.deleteMany({ where: { scopeType: "AGENT", scopeRef: agentId } });
    await tx.agentPricing.deleteMany({ where: { agentId } });
    await tx.agentStats.deleteMany({ where: { agentId } });
    await tx.agent.delete({ where: { id: agentId } });
  });
}

// ---------------- Handler ----------------
export async function GET(req: NextRequest, { params }: { params: Promise<{ slug?: string[] }> }) {
  const { slug = [] } = await params;
  const path = slug.join("/");
  const search = req.nextUrl.searchParams;

  // /auth/me
  if (path === "auth/me") {
    const auth = (await requireAuth(req)) || (await requireApiKey(req));
    if (!auth) return error("UNAUTHORIZED", "Unauthorized", 401);

    let user = auth.userId ? await prisma.user.findUnique({ where: { id: auth.userId } }) : null;
    // Auto-provision user if missing but token/auth context exists (e.g., wallet login cookie lost DB row)
    if (!user && auth.userId && (auth as any).walletAddress) {
      user = await prisma.user.create({ data: { id: auth.userId, walletAddress: (auth as any).walletAddress } });
    }
    if (!user && auth.userId) {
      user = await prisma.user.create({ data: { id: auth.userId } });
    }
    if (!user) return error("USER_NOT_FOUND", "User not found", 404);

    const ensured = await ensureOrgContext(user.id, auth.orgId);
    const memberships = await prisma.membership.findMany({ where: { userId: user.id } });
    const orgs = await prisma.organization.findMany({ where: { id: { in: memberships.map(m => m.orgId) } } });
    const activeOrg = ensured.orgId ? (orgs.find(o => o.id === ensured.orgId) ?? null) : (orgs[0] ?? null);

    return NextResponse.json({ user, memberships, activeOrg, orgs });
  }

  // /orgs
  if (path === "orgs") {
    const auth = (await requireAuth(req)) || (await requireApiKey(req));
    if (!auth) return error("UNAUTHORIZED", "Unauthorized", 401);
    const memberships = await prisma.membership.findMany({ where: { userId: auth.userId }, include: { org: true } });
    const orgs = memberships.map(m => ({ ...m.org, role: m.role }));
    return NextResponse.json({ orgs });
  }

  // /agents list
  if (path === "agents") {
    const auth = (await requireAuth(req)) || (await requireApiKey(req));
    if (!auth) return error("UNAUTHORIZED", "Unauthorized", 401);
    const orgId = search.get("orgId") || undefined;
    const status = search.get("status") || undefined;
    const where: any = {};
    if (orgId) where.orgId = orgId;
    if (status) where.status = status;
    const agents = await prisma.agent.findMany({ where, include: { pricing: true, stats: true } });
    const ratingAgg = await prisma.rating.groupBy({
      by: ["agentId"],
      _avg: { score: true },
      _count: { score: true },
      where: { agentId: { in: agents.map(a => a.id) } },
    });
    const ratingMap = new Map(ratingAgg.map(r => [r.agentId, { avg: r._avg.score ?? 0, count: r._count.score }]));
    const userOrgs = (await prisma.membership.findMany({ where: { userId: auth.userId } })).map(m => m.orgId);
    const enriched = agents
      .filter(a => userOrgs.includes(a.orgId))
      .map(a => ({
        ...a,
        ratingAvg: ratingMap.get(a.id)?.avg ?? 0,
        ratingCount: ratingMap.get(a.id)?.count ?? 0,
        identityVerified: !!a.identityTokenId,
      }));
    return NextResponse.json({ agents: enriched });
  }

  // /agents/:id/identity
  if (path.startsWith("agents/") && path.endsWith("/identity")) {
    const auth = await requireAuth(req);
    if (!auth) return error("UNAUTHORIZED", "Unauthorized", 401);
    const [, agentId] = path.split("/");
    const agent = await prisma.agent.findUnique({ where: { id: agentId } });
    if (!agent) return error("AGENT_NOT_FOUND", "Agent not found", 404);
    const scopedOrgOk = await hasOrgAccess(auth, agent.orgId);
    if (!scopedOrgOk) return error("FORBIDDEN", "Not part of organization", 403);
    return NextResponse.json({
      identity: {
        chainId: agent.identityChainId,
        contract: agent.identityContract,
        tokenId: agent.identityTokenId,
        verified: !!agent.identityTokenId,
      },
    });
  }

  // /agents/:id/ping (health check)
  if (path.startsWith("agents/") && path.endsWith("/ping")) {
    const auth = await requireAuth(req);
    if (!auth) return error("UNAUTHORIZED", "Unauthorized", 401);
    const [, agentId] = path.split("/");
    const agent = await prisma.agent.findUnique({ where: { id: agentId }, include: { pricing: true, org: true } });
    if (!agent) return error("AGENT_NOT_FOUND", "Agent not found", 404);
    const scopedOrgOk = await hasOrgAccess(auth, agent.orgId);
    if (!scopedOrgOk) return error("FORBIDDEN", "Not part of organization", 403);
    const started = Date.now();
    let ok = false;
    let detail: string | undefined;
    if (agent.endpointType === "HTTP" && agent.endpointUrl) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      try {
        const resp = await fetch(agent.endpointUrl, { method: "HEAD", signal: controller.signal });
        ok = resp.ok;
        detail = `status ${resp.status}`;
      } catch (e: any) {
        detail = e?.message || "request failed";
      } finally {
        clearTimeout(timeout);
      }
    } else {
      ok = true;
      detail = "managed endpoint";
    }
    const latencyMs = Date.now() - started;
    return NextResponse.json({
      agentId,
      ok,
      latencyMs,
      detail,
      checkedAt: new Date().toISOString(),
    });
  }

  // /agents/:id
  if (path.startsWith("agents/")) {
    const auth = (await requireAuth(req)) || (await requireApiKey(req));
    if (!auth) return error("UNAUTHORIZED", "Unauthorized", 401);
    const agentId = path.split("/")[1];
    const agent = await prisma.agent.findUnique({
      where: { id: agentId },
      include: { pricing: true, stats: true, org: true },
    });
    if (!agent) return error("AGENT_NOT_FOUND", "Agent not found", 404);
    const scopedOrgOk = await hasOrgAccess(auth, agent.orgId);
    if (!scopedOrgOk) return error("FORBIDDEN", "Not part of organization", 403);
    const rating = await prisma.rating.aggregate({
      _avg: { score: true },
      _count: { score: true },
      where: { agentId },
    });
    return NextResponse.json({
      agent: { ...agent, identityVerified: !!agent.identityTokenId },
      pricing: agent.pricing,
      stats: agent.stats,
      org: agent.org,
      rating: { avg: rating._avg.score ?? 0, count: rating._count.score },
    });
  }

  // /analytics/overview
  if (path === "analytics/overview") {
    const apiAuth = await requireApiKey(req);
    const auth = (await requireAuth(req)) || apiAuth;
    if (!auth) return error("UNAUTHORIZED", "Unauthorized", 401);
    if (apiAuth && !scopesAllow(apiAuth.scopes, "analytics"))
      return error("FORBIDDEN", "API key lacks analytics scope", 403);
    const orgId = search.get("orgId") || auth.orgId;
    const range = search.get("range") || "7d";
    const days = range === "30d" ? 30 : 7;
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const [totalCalls, successCalls, latencies, revenueAgg, topAgents, errors] = await Promise.all([
      prisma.invocation.count({ where: { startedAt: { gte: since }, ...(orgId ? { agent: { orgId } } : {}) } }),
      prisma.invocation.count({
        where: { status: "SUCCESS", startedAt: { gte: since }, ...(orgId ? { agent: { orgId } } : {}) },
      }),
      prisma.invocation.findMany({
        where: { startedAt: { gte: since }, latencyMs: { not: null }, ...(orgId ? { agent: { orgId } } : {}) },
        select: { latencyMs: true },
        orderBy: { latencyMs: "asc" },
      }),
      prisma.usageRecord.aggregate({
        _sum: { amount: true },
        where: { createdAt: { gte: since }, ...(orgId ? { agent: { orgId } } : {}) },
      }),
      prisma.invocation.groupBy({
        by: ["agentId"],
        _count: { agentId: true },
        where: { startedAt: { gte: since }, status: "SUCCESS", ...(orgId ? { agent: { orgId } } : {}) },
        orderBy: { _count: { agentId: "desc" } },
        take: 5,
      }),
      prisma.invocation.groupBy({
        by: ["errorCode"],
        _count: { errorCode: true },
        where: { status: "FAILED", startedAt: { gte: since }, ...(orgId ? { agent: { orgId } } : {}) },
      }),
    ]);

    const p99Index = Math.max(0, Math.floor(latencies.length * 0.99) - 1);
    const p99 = latencies[p99Index]?.latencyMs ?? null;
    const successRate = totalCalls === 0 ? 0 : successCalls / totalCalls;
    const errorRate = totalCalls === 0 ? 0 : (totalCalls - successCalls) / totalCalls;
    const revenue = revenueAgg._sum.amount?.toString() ?? "0";
    const agentIds = topAgents.map(t => t.agentId);
    const agentMeta = agentIds.length
      ? await prisma.agent.findMany({ where: { id: { in: agentIds } }, select: { id: true, name: true } })
      : [];
    const top = topAgents.map(t => ({
      agentId: t.agentId,
      agentName: agentMeta.find(a => a.id === t.agentId)?.name ?? t.agentId,
      calls: t._count.agentId,
    }));

    return NextResponse.json({
      range,
      totalCalls,
      successRate,
      errorRate,
      p99LatencyMs: p99,
      revenue,
      topAgents: top,
      errorBreakdown: errors.map(e => ({ code: e.errorCode, count: e._count.errorCode })),
    });
  }

  // /public/agents
  if (path === "public/agents") {
    const category = search.get("category") || undefined;
    const sort = search.get("sort") || undefined;
    const limit = Number(search.get("limit") || "20");
    const offset = Number(search.get("offset") || "0");
    const tokenSymbol = search.get("tokenSymbol") || undefined;
    const searchText = search.get("q") || search.get("search") || undefined;
    const minPrice = search.get("minPrice");
    const maxPrice = search.get("maxPrice");
    const where: any = { status: "ACTIVE" };
    if (category) where.category = category;
    if (searchText) {
      where.OR = [
        { name: { contains: searchText, mode: "insensitive" } },
        { description: { contains: searchText, mode: "insensitive" } },
      ];
    }
    if (tokenSymbol) where.pricing = { tokenSymbol };
    if (minPrice || maxPrice) {
      where.pricing = {
        ...(where.pricing || {}),
        pricePerCall: {
          ...(minPrice ? { gte: decimalFrom(minPrice) } : {}),
          ...(maxPrice ? { lte: decimalFrom(maxPrice) } : {}),
        },
      };
    }
    const orderBy: any = [];
    if (sort === "price_asc") orderBy.push({ pricing: { pricePerCall: "asc" } });
    if (sort === "price_desc") orderBy.push({ pricing: { pricePerCall: "desc" } });
    if (sort === "revenue") orderBy.push({ stats: { revenue7d: "desc" } });
    if (sort === "success") orderBy.push({ stats: { successRate: "desc" } });
    const agents = await prisma.agent.findMany({
      where,
      include: { pricing: true, stats: true },
      skip: offset,
      take: limit,
      orderBy: orderBy.length ? orderBy : [{ createdAt: "desc" }],
    });
    const ratingAgg = await prisma.rating.groupBy({
      by: ["agentId"],
      _avg: { score: true },
      _count: { score: true },
      where: { agentId: { in: agents.map(a => a.id) } },
    });
    const ratingMap = new Map(ratingAgg.map(r => [r.agentId, { avg: r._avg.score ?? 0, count: r._count.score }]));
    // add computed score for marketplace sorting when requested
    const withScore = agents.map(a => {
      const revenue7d = Number(a.stats?.revenue7d ?? 0);
      const successRate = a.stats?.successRate ?? 0;
      const rating = ratingMap.get(a.id);
      const ratingAvg = rating?.avg ?? 0;
      const ratingCount = rating?.count ?? 0;
      const score = successRate * 0.5 + Math.log10(revenue7d + 1) * 0.3 + (ratingAvg / 5) * 0.2;
      return { ...a, score, ratingAvg, ratingCount, identityVerified: !!a.identityTokenId };
    });
    const sorted =
      sort === "score"
        ? withScore.sort((a, b) => b.score - a.score)
        : sort === "rating"
          ? withScore.sort((a, b) => (b.ratingAvg ?? 0) - (a.ratingAvg ?? 0))
          : withScore;
    return NextResponse.json({ agents: sorted, total: sorted.length });
  }

  // /public/agents/:id
  if (path.startsWith("public/agents/")) {
    const agentId = path.split("/")[2];
    const agent = await prisma.agent.findUnique({
      where: { id: agentId },
      include: { pricing: true, stats: true, org: true },
    });
    if (!agent || agent.status !== "ACTIVE") return error("AGENT_NOT_FOUND", "Agent not found", 404);
    const ratings = await prisma.rating.aggregate({
      _avg: { score: true },
      _count: { score: true },
      where: { agentId },
    });
    return NextResponse.json({
      agent: { ...agent, endpointAuthConfig: undefined, identityVerified: !!agent.identityTokenId },
      pricing: agent.pricing,
      stats: agent.stats,
      owner: { orgName: agent.org.name },
      rating: { avg: ratings._avg.score ?? 0, count: ratings._count.score },
    });
  }

  // /payment-sessions/:id
  if (path.startsWith("payment-sessions/")) {
    const sessionId = path.split("/")[1];
    const session = await prisma.paymentSession.findUnique({ where: { id: sessionId } });
    if (!session) return error("NOT_FOUND", "Session not found", 404);
    const pricing = await prisma.agentPricing.findUnique({ where: { agentId: session.agentId } });
    return NextResponse.json({
      session: { ...session, tokenSymbol: pricing?.tokenSymbol, decimals: pricing?.decimals ?? session.decimals },
    });
  }

  // /billing/summary
  if (path === "billing/summary") {
    const auth = (await requireAuth(req)) || (await requireApiKey(req));
    if (!auth) return error("UNAUTHORIZED", "Unauthorized", 401);
    let orgId = search.get("orgId") || auth.orgId || undefined;
    // If user doesn't have access to the requested org, fall back to their token's org
    if (orgId && !(await hasOrgAccess(auth, orgId))) {
      orgId = auth.orgId;
    }
    // Still validate access to ensure user has at least one valid org
    if (auth.userId && !orgId) {
      const ensured = await ensureOrgContext(auth.userId, undefined);
      orgId = ensured.orgId;
    }
    if (!orgId) return error("INVALID_ORG", "orgId required", 400);
    if (!(await hasOrgAccess(auth, orgId))) {
      return error("FORBIDDEN", "Not part of org", 403);
    }
    const balances = await prisma.balance.findMany({ where: { ownerId: orgId, ownerType: "ORG" } });
    const agents = await prisma.agent.findMany({ where: { orgId } });
    const agentIds = agents.map(a => a.id);
    const usage = await prisma.usageRecord.findMany({ where: { agentId: { in: agentIds } } });
    const now = new Date();
    const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonthEnd = thisMonthStart;
    const toNumber = (d: Prisma.Decimal) => Number(d.toString());
    const revenueThisMonth = usage
      .filter(u => u.createdAt >= thisMonthStart)
      .reduce((s, u) => s + toNumber(u.amount), 0);
    const revenueLastMonth = usage
      .filter(u => u.createdAt >= lastMonthStart && u.createdAt < lastMonthEnd)
      .reduce((s, u) => s + toNumber(u.amount), 0);
    const totalRevenue = usage.reduce((s, u) => s + toNumber(u.amount), 0);
    return NextResponse.json({
      orgId,
      balances,
      metrics: {
        revenueThisMonth: revenueThisMonth.toFixed(2),
        revenueLastMonth: revenueLastMonth.toFixed(2),
        totalRevenue: totalRevenue.toFixed(2),
      },
    });
  }

  // /invocations (recent)
  if (path === "invocations") {
    const auth = (await requireAuth(req)) || (await requireApiKey(req));
    if (!auth) return error("UNAUTHORIZED", "Unauthorized", 401);
    const limit = Number(search.get("limit") || "50");
    const agentId = search.get("agentId") || undefined;
    const inv = await prisma.invocation.findMany({
      orderBy: { startedAt: "desc" },
      take: limit,
      where: agentId ? { agentId } : undefined,
      include: { agent: { include: { pricing: true } }, usage: true },
    });
    const sessionIds = inv.map(i => i.sessionId).filter(Boolean) as string[];
    const paymentSessions = sessionIds.length
      ? await prisma.paymentSession.findMany({ where: { id: { in: sessionIds } } })
      : [];
    const sessionMap = new Map(paymentSessions.map(s => [s.id, s]));
    const enriched = inv.map(i => {
      const session = i.sessionId ? sessionMap.get(i.sessionId) : undefined;
      const receiptTx = i.usage?.onchainReceiptTxHash;
      const paymentTx = receiptTx || session?.paymentTxHash || undefined;
      const price = session?.price?.toString?.() ?? i.usage?.amount?.toString?.() ?? undefined;
      const decimals = session?.decimals ?? i.agent?.pricing?.decimals ?? undefined;
      return {
        id: i.id,
        agentId: i.agentId,
        agentName: i.agent?.name,
        identityTokenId: i.agent?.identityTokenId ?? undefined,
        identityContract: i.agent?.identityContract ?? undefined,
        callerRef: i.callerRef,
        status: i.status,
        latencyMs: i.latencyMs,
        startedAt: i.startedAt,
        finishedAt: i.finishedAt,
        errorCode: i.errorCode,
        sessionId: i.sessionId ?? undefined,
        paymentTxHash: paymentTx,
        receiptTxHash: receiptTx,
        receiptId: i.usage?.onchainReceiptId ?? undefined,
        chainId: i.usage?.chainId ?? session?.chainId ?? undefined,
        tokenAddress: i.usage?.tokenAddress ?? session?.tokenAddress ?? undefined,
        price,
        decimals,
        requestHash: i.requestHash,
        requestPayload: i.requestPayload ?? undefined,
      };
    });
    return NextResponse.json({ invocations: enriched });
  }

  // /ratings (list)
  if (path === "ratings") {
    const agentId = search.get("agentId") || undefined;
    const limit = Number(search.get("limit") || "50");
    const where: any = {};
    if (agentId) where.agentId = agentId;
    const ratings = await prisma.rating.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: limit,
    });
    return NextResponse.json({ ratings });
  }

  // /api-keys
  if (path === "api-keys") {
    const auth = (await requireAuth(req)) || (await requireApiKey(req));
    if (!auth) return error("UNAUTHORIZED", "Unauthorized", 401);
    const keys = await prisma.apiKey.findMany({
      where: { OR: [{ userId: auth.userId }, auth.orgId ? { orgId: auth.orgId } : undefined].filter(Boolean) as any },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ apiKeys: keys });
  }

  // /billing/payouts
  if (path === "billing/payouts") {
    const auth = (await requireAuth(req)) || (await requireApiKey(req));
    if (!auth) return error("UNAUTHORIZED", "Unauthorized", 401);
    let orgId = search.get("orgId") || auth.orgId || undefined;
    const status = search.get("status") || undefined;
    // If user doesn't have access to the requested org, fall back to their token's org
    if (orgId && !(await hasOrgAccess(auth, orgId))) {
      orgId = auth.orgId;
    }
    if (auth.userId && !orgId) {
      const ensured = await ensureOrgContext(auth.userId, undefined);
      orgId = ensured.orgId;
    }
    if (!orgId) return error("INVALID_ORG", "orgId required", 400);
    if (!(await hasOrgAccess(auth, orgId))) return error("FORBIDDEN", "Not part of org", 403);
    const where: any = { orgId };
    if (status) where.status = status;
    const payouts = await prisma.payout.findMany({ where, orderBy: { createdAt: "desc" } });
    return NextResponse.json({ payouts });
  }

  // /budgets
  if (path === "budgets") {
    const auth = (await requireAuth(req)) || (await requireApiKey(req));
    if (!auth) return error("UNAUTHORIZED", "Unauthorized", 401);
    const orgId = search.get("orgId") || auth.orgId;
    if (!orgId) return error("INVALID_ORG", "orgId required", 400);
    const policies = await prisma.budgetPolicy.findMany({ where: { orgId } });
    return NextResponse.json({ policies });
  }

  // CSV exports
  if (path === "exports/invocations") {
    const auth = (await requireAuth(req)) || (await requireApiKey(req));
    if (!auth) return error("UNAUTHORIZED", "Unauthorized", 401);
    const limit = Number(search.get("limit") || "500");
    const orgId = search.get("orgId") || auth.orgId;
    const inv = await prisma.invocation.findMany({
      where: orgId ? { agent: { orgId } } : undefined,
      orderBy: { startedAt: "desc" },
      take: limit,
      include: { usage: true, agent: true },
    });
    const rows = [
      [
        "id",
        "agent",
        "caller",
        "status",
        "latencyMs",
        "paymentTxHash",
        "receiptTxHash",
        "receiptId",
        "requestPayload",
      ].join(","),
      ...inv.map(i =>
        [
          i.id,
          `"${i.agent?.name || i.agentId}"`,
          i.callerRef,
          i.status,
          i.latencyMs ?? "",
          i.usage?.onchainReceiptTxHash || "",
          i.usage?.onchainReceiptTxHash || "",
          i.usage?.onchainReceiptId || "",
          JSON.stringify(i.requestPayload || {}),
        ].join(","),
      ),
    ].join("\n");
    return new NextResponse(rows, { headers: { "content-type": "text/csv" } });
  }

  if (path === "exports/usage") {
    const auth = (await requireAuth(req)) || (await requireApiKey(req));
    if (!auth) return error("UNAUTHORIZED", "Unauthorized", 401);
    const orgId = search.get("orgId") || auth.orgId;
    const usage = await prisma.usageRecord.findMany({
      where: orgId ? { agent: { orgId } } : undefined,
      orderBy: { createdAt: "desc" },
      take: 500,
      include: { agent: true },
    });
    const rows = [
      ["id", "agent", "amount", "token", "chainId", "caller", "receiptId", "receiptTxHash", "createdAt"].join(","),
      ...usage.map(u =>
        [
          u.id,
          `"${u.agent?.name || u.agentId}"`,
          u.amount,
          u.tokenAddress,
          u.chainId,
          u.callerRef,
          u.onchainReceiptId || "",
          u.onchainReceiptTxHash || "",
          u.createdAt.toISOString(),
        ].join(","),
      ),
    ].join("\n");
    return new NextResponse(rows, { headers: { "content-type": "text/csv" } });
  }

  // /webhooks
  if (path === "webhooks") {
    const auth = (await requireAuth(req)) || (await requireApiKey(req));
    if (!auth) return error("UNAUTHORIZED", "Unauthorized", 401);
    const orgId = search.get("orgId") || auth.orgId;
    if (!orgId) return error("INVALID_ORG", "orgId required", 400);
    const hooks = await prisma.webhookEndpoint.findMany({ where: { orgId } });
    return NextResponse.json({ webhooks: hooks });
  }

  return error("NOT_FOUND", "Route not found", 404);
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ slug?: string[] }> }) {
  const { slug = [] } = await params;
  const path = slug.join("/");
  const body = await parseBody(req);

  // Auth login
  if (path === "auth/login") {
    const { email, password } = body;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.passwordHash || !(await bcrypt.compare(password, user.passwordHash))) {
      return error("INVALID_CREDENTIALS", "Invalid credentials", 401);
    }
    const memberships = await prisma.membership.findMany({ where: { userId: user.id } });
    const payload = { userId: user.id, orgId: memberships[0]?.orgId };
    const token = {
      accessToken: signAccessToken(payload),
      expiresIn: 3600,
      refreshToken: signRefreshToken(payload),
    };
    return withAuthCookies({ user, token }, token);
  }

  // wallet challenge
  if (path === "auth/wallet-challenge") {
    const { walletAddress } = body;
    if (!walletAddress) return error("INVALID_BODY", "walletAddress required");
    const nonce = uuid();
    await prisma.walletNonce.create({ data: { walletAddress: walletAddress.toLowerCase(), nonce } });
    const message = `Sign this message to login: nonce:${nonce}`;
    return NextResponse.json({ walletAddress, message, nonce });
  }

  // wallet verify
  if (path === "auth/wallet-verify") {
    const { walletAddress, nonce, signature } = body;
    if (!walletAddress || !nonce || !signature) return error("INVALID_BODY", "walletAddress/nonce/signature required");
    const record = await prisma.walletNonce.findFirst({ where: { walletAddress: walletAddress.toLowerCase(), nonce } });
    if (!record) return error("INVALID_NONCE", "Nonce expired or invalid", 400);
    const message = `Sign this message to login: nonce:${nonce}`;
    const ok = await verifyMessage({ address: walletAddress as `0x${string}`, message, signature });
    if (!ok) return error("INVALID_SIGNATURE", "Signature mismatch", 401);
    let user = await prisma.user.findUnique({ where: { walletAddress: walletAddress.toLowerCase() } });
    if (!user) {
      user = await prisma.user.create({ data: { walletAddress: walletAddress.toLowerCase() } });
    }
    let memberships = await prisma.membership.findMany({ where: { userId: user.id } });
    if (memberships.length === 0) {
      const org = await prisma.organization.create({ data: { name: `Org-${walletAddress.slice(0, 6)}` } });
      const membership = await prisma.membership.create({ data: { orgId: org.id, userId: user.id, role: "OWNER" } });
      memberships = [membership];
    }
    const payload = { userId: user.id, orgId: memberships[0]?.orgId };
    const token = {
      accessToken: signAccessToken(payload),
      expiresIn: 3600,
      refreshToken: signRefreshToken(payload),
    };
    return withAuthCookies({ user, token }, token);
  }

  // refresh access token
  if (path === "auth/refresh") {
    const refreshHeader = req.headers.get("authorization");
    const cookieRefresh = req.cookies.get("ax_refresh")?.value;
    const raw = refreshHeader?.startsWith("Bearer ") ? refreshHeader.slice(7) : cookieRefresh;
    if (!raw) return error("UNAUTHORIZED", "No refresh token", 401);
    try {
      const jwt = await import("jsonwebtoken");
      const payload = jwt.verify(raw, process.env.JWT_SECRET || "dev-secret") as { userId: string; orgId?: string };
      const accessToken = signAccessToken(payload);
      const refreshToken = signRefreshToken(payload);
      return withAuthCookies({ token: { accessToken, refreshToken } }, { accessToken, refreshToken });
    } catch {
      return error("UNAUTHORIZED", "Invalid refresh token", 401);
    }
  }

  // create org
  if (path === "orgs") {
    const auth = await requireAuth(req);
    if (!auth) return error("UNAUTHORIZED", "Unauthorized", 401);
    const { name } = body;
    if (!name) return error("INVALID_BODY", "name required");
    const org = await prisma.organization.create({ data: { name } });
    const membership = await prisma.membership.create({ data: { orgId: org.id, userId: auth.userId, role: "OWNER" } });
    return NextResponse.json({ org, membership });
  }

  // create agent
  if (path === "agents") {
    const auth = (await requireAuth(req)) || (await requireApiKey(req));
    if (!auth) return error("UNAUTHORIZED", "Unauthorized", 401);
    try {
      const data = body;
      // If user doesn't have access to the requested org, fall back to their token's org
      if (data.orgId && !(await hasOrgAccess(auth, data.orgId))) {
        data.orgId = auth.orgId;
      }
      // Auto-provision org for new users (or when none exists) to avoid FORBIDDEN.
      if (auth.userId && !data.orgId) {
        const ensured = await ensureOrgContext(auth.userId, undefined);
        data.orgId = ensured.orgId;
      } else if (auth.orgId && !data.orgId) {
        data.orgId = auth.orgId;
      }
      if (!data.orgId) return error("INVALID_ORG", "orgId required", 400);
      if (!(await hasOrgAccess(auth, data.orgId))) {
        return error("FORBIDDEN", "Not part of organization", 403);
      }
      const currentUser = await prisma.user.findUnique({ where: { id: auth.userId } });
      const agent = await prisma.agent.create({
        data: {
          orgId: data.orgId,
          name: data.name,
          description: data.description,
          logoUrl: data.logoUrl,
          category: data.category,
          status: "ACTIVE",
          endpointType: data.endpointType,
          endpointUrl: data.endpointUrl,
          endpointAuthType: data.endpointAuthType,
          endpointAuthConfig: data.endpointAuthConfig as any,
          identityChainId: data.identity?.chainId ?? undefined,
          identityContract: data.identity?.contract ?? undefined,
          identityTokenId: data.identity?.tokenId ?? undefined,
        },
      });
      let pricing = null;
      if (data.pricing) {
        pricing = await prisma.agentPricing.create({
          data: {
            agentId: agent.id,
            chainId: data.pricing.chainId,
            tokenAddress: data.pricing.tokenAddress,
            tokenSymbol: data.pricing.tokenSymbol,
            decimals: data.pricing.decimals ?? 18,
            pricePerCall: decimalFrom(data.pricing.pricePerCall),
            freeCalls:
              data.pricing.freeCalls ??
              Number(process.env.FREE_CALLS_DEFAULT || process.env.NEXT_PUBLIC_FREE_CALLS_DEFAULT || 1),
            tierInfo: data.pricing.tierInfo as any,
          },
        });
      }
      await prisma.agentStats.create({ data: { agentId: agent.id } });
      // Only mint if the caller explicitly asks (identity.mintNow) or provided a tokenId.
      const wantsMint = data.identity?.mintNow === true;
      if (!data.identity?.tokenId && wantsMint) {
        const identity = await onchainService.createIdentity({
          orgId: data.orgId,
          agentId: agent.id,
          ownerAddress:
            (currentUser?.walletAddress as string | undefined) || "0x0000000000000000000000000000000000000000",
          metadataUri: data.logoUrl ?? "",
        });
        if (identity) {
          await prisma.agent.update({
            where: { id: agent.id },
            data: {
              identityChainId: identity.chainId,
              identityContract: identity.contract,
              identityTokenId: identity.tokenId,
            },
          });
        }
      }
      const fullAgent = await prisma.agent.findUnique({ where: { id: agent.id } });
      return NextResponse.json({ agent: fullAgent, pricing }, { status: 201 });
    } catch (e: any) {
      return error("AGENT_CREATE_FAILED", e?.message || "Create agent failed", 500, e?.stack);
    }
  }

  // mint / attach onchain identity
  if (path.startsWith("agents/") && path.endsWith("/identity")) {
    const auth = await requireAuth(req);
    if (!auth) return error("UNAUTHORIZED", "Unauthorized", 401);
    const [, agentId] = path.split("/");
    const agent = await prisma.agent.findUnique({ where: { id: agentId } });
    if (!agent) return error("AGENT_NOT_FOUND", "Agent not found", 404);
    if (!DISABLE_AUTH) {
      const scopedOrgOk = await hasOrgAccess(auth, agent.orgId);
      if (!scopedOrgOk) return error("FORBIDDEN", "Not part of organization", 403);
    }

    // If client already submitted an on-chain tx, verify & attach
    if (body?.txHash) {
      try {
        const decoded = await onchainService.parseIdentityMintTx({ txHash: body.txHash });
        const currentUser = await prisma.user.findUnique({ where: { id: auth.userId } });
        if (
          currentUser?.walletAddress &&
          decoded.owner &&
          decoded.owner.toLowerCase() !== currentUser.walletAddress.toLowerCase()
        ) {
          return error("FORBIDDEN", "Wallet mismatch for identity mint", 403);
        }
        const updated = await prisma.agent.update({
          where: { id: agentId },
          data: {
            identityChainId: decoded.chainId,
            identityContract: decoded.contract,
            identityTokenId: decoded.tokenId,
          },
        });
        return NextResponse.json({
          identity: {
            chainId: updated.identityChainId,
            contract: updated.identityContract,
            tokenId: updated.identityTokenId,
            txHash: decoded.txHash,
            verified: !!updated.identityTokenId,
          },
        });
      } catch (e: any) {
        return error("IDENTITY_VERIFY_FAILED", e?.message || "Failed to verify mint tx", 400);
      }
    }

    // Server-side mint fallback (platform signer)
    const currentUser = await prisma.user.findUnique({ where: { id: auth.userId } });
    const owner = (currentUser?.walletAddress as string | undefined) || undefined;
    if (!owner) return error("MISSING_WALLET", "Please connect wallet before minting", 400);
    try {
      const identity = await onchainService.createIdentity({
        orgId: agent.orgId,
        agentId,
        ownerAddress: owner,
        metadataUri: agent.logoUrl ?? "",
      });
      const updated = await prisma.agent.update({
        where: { id: agentId },
        data: {
          identityChainId: identity.chainId,
          identityContract: identity.contract,
          identityTokenId: identity.tokenId,
        },
      });
      return NextResponse.json({
        identity: {
          chainId: updated.identityChainId,
          contract: updated.identityContract,
          tokenId: updated.identityTokenId,
          txHash: identity.txHash,
          verified: !!updated.identityTokenId,
        },
      });
    } catch (e: any) {
      return error("IDENTITY_MINT_FAILED", e?.message || "Mint failed", 400);
    }
  }

  // invoke
  if (path === "invoke") {
    const apiAuth = await requireApiKey(req);
    const { agentId, payload, sessionId, paymentTxHash, callerContext } = body;
    const agent = await prisma.agent.findUnique({ where: { id: agentId }, include: { pricing: true, stats: true } });
    if (!agent || !agent.pricing) return error("AGENT_NOT_FOUND", "Agent not found", 404);
    if (agent.status && agent.status !== "ACTIVE") return error("AGENT_NOT_ACTIVE", "Agent not approved", 403);
    if (apiAuth && !scopesAllow(apiAuth.scopes, "invoke")) return error("FORBIDDEN", "API key lacks invoke scope", 403);
    const callerType = callerContext?.type ?? (apiAuth?.orgId ? "ORG" : apiAuth?.userId ? "USER" : "USER");
    const callerRef = callerContext?.id ?? apiAuth?.orgId ?? apiAuth?.userId ?? "anon";

    // blocklist checks
    const blocked = await prisma.blocklist.findFirst({
      where: {
        OR: [
          { type: "agent", ref: agentId },
          { type: "org", ref: agent.orgId },
          { type: "caller", ref: callerRef },
        ],
      },
    });
    if (blocked) return error("BLOCKED", "Caller or agent blocked", 403);

    // budget checks (monthly)
    const policies = await prisma.budgetPolicy.findMany({
      where: {
        orgId: agent.orgId,
        OR: [
          { scopeType: "ORG", scopeRef: agent.orgId },
          { scopeType: "AGENT", scopeRef: agentId },
          callerType === "USER" ? { scopeType: "USER", scopeRef: callerRef } : undefined,
        ].filter(Boolean) as any,
      },
    });
    if (policies.length) {
      const startMonth = new Date();
      startMonth.setDate(1);
      startMonth.setHours(0, 0, 0, 0);
      const usage = await prisma.usageRecord.groupBy({
        by: ["agentId", "callerRef"],
        _sum: { amount: true },
        where: {
          createdAt: { gte: startMonth },
          agentId,
        },
      });
      const usedAmount = (policy: any) => {
        if (policy.scopeType === "ORG") {
          return usage.reduce((acc, u) => acc.plus(u._sum.amount ?? 0), new Prisma.Decimal(0));
        }
        if (policy.scopeType === "AGENT") {
          return usage.reduce(
            (acc, u) => (u.agentId === agentId ? acc.plus(u._sum.amount ?? 0) : acc),
            new Prisma.Decimal(0),
          );
        }
        return usage
          .filter(u => u.callerRef === callerRef)
          .reduce((acc, u) => acc.plus(u._sum.amount ?? 0), new Prisma.Decimal(0));
      };
      for (const p of policies) {
        const used = usedAmount(p);
        const price = agent.pricing.pricePerCall;
        if (used.plus(price).gt(p.monthlyLimit)) {
          await sendWebhooks(agent.orgId, "budget_exceeded", {
            policyId: p.id,
            scopeType: p.scopeType,
            scopeRef: p.scopeRef,
            agentId,
            callerRef,
            attemptedAmount: price.toString(),
          });
          return error("BUDGET_EXCEEDED", "Budget limit reached", 402);
        }
      }
    }
    const freeUsed = await prisma.invocation.count({ where: { agentId, callerRef, status: "SUCCESS" } });
    let paymentSession = sessionId ? await prisma.paymentSession.findUnique({ where: { id: sessionId } }) : null;
    const price = agent.pricing.pricePerCall;
    const decimals = agent.pricing.decimals ?? 18;
    const defaultFreeCalls = Number(process.env.FREE_CALLS_DEFAULT || process.env.NEXT_PUBLIC_FREE_CALLS_DEFAULT || 1);
    const effectiveFreeCalls = Number.isFinite(defaultFreeCalls) ? defaultFreeCalls : (agent.pricing.freeCalls ?? 0);
    const needPayment = freeUsed >= effectiveFreeCalls;
    if (needPayment) {
      if (!paymentSession) {
        const expires = new Date(Date.now() + 30 * 60 * 1000);
        paymentSession = await prisma.paymentSession.create({
          data: {
            agentId,
            callerType,
            callerRef,
            chainId: agent.pricing.chainId,
            tokenAddress: agent.pricing.tokenAddress,
            price,
            decimals,
            paymentTargetAddress: process.env.PAYMENT_VAULT_ADDRESS || "0xVault00000000000000000000000000000000",
            status: "PENDING",
            expiresAt: expires,
          },
        });
        return NextResponse.json(
          {
            code: 402,
            message: "Payment required to invoke this agent.",
            paymentSession: {
              ...paymentSession,
              tokenSymbol: agent.pricing.tokenSymbol,
              decimals,
            },
            paymentHint: {
              type: "erc20_transfer",
              to: paymentSession.paymentTargetAddress,
              token: agent.pricing.tokenAddress,
              amount: price.toString(),
              chainId: agent.pricing.chainId,
            },
          },
          { status: 402 },
        );
      }
      if (paymentSession.status !== "PAID") {
        if (paymentTxHash) {
          paymentSession = await prisma.paymentSession.update({
            where: { id: paymentSession.id },
            data: { status: "PAID", paymentTxHash },
          });
        } else {
          return NextResponse.json(
            {
              code: 402,
              message: "Payment required to invoke this agent.",
              paymentSession: {
                ...paymentSession,
                tokenSymbol: agent.pricing.tokenSymbol,
                decimals,
              },
              paymentHint: {
                type: "erc20_transfer",
                to: paymentSession.paymentTargetAddress,
                token: agent.pricing.tokenAddress,
                amount: price.toString(),
                chainId: agent.pricing.chainId,
              },
            },
            { status: 402 },
          );
        }
      }
    }

    // Adapt payload for HTTP agents expecting {query:string}
    let adaptedPayload = payload;
    if (agent.endpointType === "HTTP") {
      if (payload?.messages) {
        const lastUser = [...(payload.messages as any[])].reverse().find((m: any) => m.role === "user")?.content;
        const q = (lastUser || payload.query || "hello world").toString();
        adaptedPayload = { query: q.length >= 3 ? q : "hello world" };
      } else {
        const q = (payload?.query ?? "hello world").toString();
        adaptedPayload = { ...payload, query: q.length >= 3 ? q : "hello world" };
      }
    }

    const start = Date.now();
    const invocation = await prisma.invocation.create({
      data: {
        agentId,
        callerType,
        callerRef,
        sessionId: paymentSession?.id,
        requestPayload: adaptedPayload as any,
        requestHash: keccak256(stringToBytes(JSON.stringify(adaptedPayload))),
        status: "RUNNING",
      },
    });

    let resultText = "";
    let raw: any = {};
    try {
      const result = await invokeManagedAgent({
        endpointType: agent.endpointType as "HTTP" | "MANAGED",
        endpointUrl: agent.endpointUrl ?? undefined,
        endpointAuthType: agent.endpointAuthType ?? undefined,
        endpointAuthConfig: agent.endpointAuthConfig ?? undefined,
        payload: adaptedPayload,
      });
      resultText = result.text;
      raw = result.raw;
    } catch (err: any) {
      await prisma.invocation.update({
        where: { id: invocation.id },
        data: {
          status: "FAILED",
          finishedAt: new Date(),
          latencyMs: Date.now() - start,
          errorCode: "AGENT_CALL_FAILED",
        },
      });
      await sendWebhooks(agent.orgId, "invoke_failed", {
        invocationId: invocation.id,
        agentId,
        callerRef,
        error: err?.message || "AGENT_CALL_FAILED",
      });
      return error("AGENT_CALL_FAILED", err.message || "Agent call failed", 500);
    }

    const latency = Date.now() - start;
    await prisma.invocation.update({
      where: { id: invocation.id },
      data: { status: "SUCCESS", finishedAt: new Date(), latencyMs: latency },
    });

    // Update aggregate stats (total calls / revenue)
    const revenueInc = needPayment && paymentSession?.status === "PAID" ? price : new Prisma.Decimal(0);
    await prisma.agentStats.upsert({
      where: { agentId },
      update: {
        totalCalls: { increment: 1 },
        calls7d: { increment: 1 },
        totalRevenue: { increment: revenueInc },
        revenue7d: { increment: revenueInc },
        successRate: { set: 1 }, // placeholder; refine with real rolling calc
      },
      create: {
        agentId,
        totalCalls: 1,
        calls7d: 1,
        totalRevenue: revenueInc,
        revenue7d: revenueInc,
        successRate: 1,
      },
    });

    let receipt = null;
    if (needPayment && paymentSession?.status === "PAID") {
      const onchainReceipt = await onchainService.recordReceipt({
        agentId,
        identityTokenId: agent.identityTokenId ?? "0",
        caller: callerContext?.id ?? "0x0",
        tokenAddress: agent.pricing.tokenAddress,
        amount: price.toString(),
        chainId: agent.pricing.chainId,
        requestHash: invocation.requestHash,
        paymentTxHash: paymentSession.paymentTxHash ?? zeroHash,
        decimals,
      });
      receipt = onchainReceipt;
      const feeBps = Number(process.env.PLATFORM_FEE_BPS || "500");
      const fee = price.mul(feeBps).div(10000);
      const net = price.minus(fee);
      await prisma.usageRecord.create({
        data: {
          invocationId: invocation.id,
          agentId,
          callerType,
          callerRef,
          chainId: agent.pricing.chainId,
          tokenAddress: agent.pricing.tokenAddress,
          amount: price,
          platformFeeAmount: fee,
          onchainReceiptId: onchainReceipt.receiptId,
          onchainReceiptTxHash: onchainReceipt.txHash,
        },
      });
      const balance = await ensureBalance("ORG", agent.orgId, agent.pricing.tokenAddress);
      await prisma.balance.update({
        where: { id: balance.id },
        data: { availableAmount: balance.availableAmount.plus(price) },
      });
      const platformBalance = await ensureBalance("PLATFORM", "platform", agent.pricing.tokenAddress);
      await prisma.balance.update({
        where: { id: platformBalance.id },
        data: { availableAmount: platformBalance.availableAmount.plus(fee) },
      });
      // replace org balance add with net
      await prisma.balance.update({
        where: { id: balance.id },
        data: { availableAmount: balance.availableAmount.minus(price).plus(net) },
      });
    }

    await prisma.agentStats.update({
      where: { agentId },
      data: {
        totalCalls: (agent.stats?.totalCalls ?? 0) + 1,
        totalRevenue: needPayment
          ? decimalFrom(agent.stats?.totalRevenue ?? 0).plus(price)
          : (agent.stats?.totalRevenue ?? new Prisma.Decimal(0)),
        successRate:
          ((agent.stats?.successRate ?? 0) * (agent.stats?.totalCalls ?? 0) + 1) / ((agent.stats?.totalCalls ?? 0) + 1),
      },
    });

    await sendWebhooks(agent.orgId, "invoke_succeeded", {
      invocationId: invocation.id,
      agentId,
      callerRef,
      latencyMs: latency,
      billing:
        needPayment && receipt
          ? { onchainReceiptId: receipt.receiptId, onchainReceiptTxHash: receipt.txHash, amount: price.toString() }
          : undefined,
    });

    return NextResponse.json({
      code: 200,
      invocation: {
        id: invocation.id,
        agentId,
        status: "SUCCESS",
        sessionId: paymentSession?.id,
        startedAt: invocation.startedAt,
        finishedAt: new Date(),
        latencyMs: latency,
      },
      output: {
        text: resultText,
        raw,
      },
      billing:
        needPayment && receipt
          ? {
              price: price.toString(),
              tokenAddress: agent.pricing.tokenAddress,
              chainId: agent.pricing.chainId,
              onchainReceiptId: receipt.receiptId,
              onchainReceiptTxHash: receipt.txHash,
            }
          : undefined,
    });
  }

  // create rating
  if (path === "ratings") {
    const auth = await requireAuth(req);
    if (!auth) return error("UNAUTHORIZED", "Unauthorized", 401);
    const { agentId, invocationId, score, comment } = body;
    if (!agentId || typeof score !== "number") return error("INVALID_BODY", "agentId and score required");
    if (score < 1 || score > 5) return error("INVALID_BODY", "score must be 1-5");
    if (invocationId) {
      const inv = await prisma.invocation.findUnique({ where: { id: invocationId } });
      if (!inv || inv.agentId !== agentId) return error("INVALID_INVOCATION", "invocation not found for agent");
    }
    // Try to attach on-chain feedback when invocation and receipt exist
    if (invocationId) {
      const inv = await prisma.invocation.findUnique({
        where: { id: invocationId },
        include: { usage: true, agent: true },
      });
      if (inv?.agent?.identityTokenId && inv.usage?.onchainReceiptTxHash) {
        try {
          await onchainService.recordFeedback({
            agentId: inv.agent.identityTokenId,
            caller: auth.orgId || auth.userId,
            score,
            requestHash: inv.requestHash,
            paymentTxHash: inv.usage.onchainReceiptTxHash as string,
            comment,
            chainId: inv.usage.chainId,
          });
        } catch {
          // best-effort
        }
      }
    }
    const rating = await prisma.rating.create({
      data: {
        agentId,
        invocationId,
        callerRef: auth.orgId || auth.userId,
        score,
        comment,
        // onchainTxHash field removed from schema, but kept in response for transparency
      },
    });
    return NextResponse.json({ rating }, { status: 201 });
  }

  // create payout
  if (path === "billing/payouts") {
    const auth = (await requireAuth(req)) || (await requireApiKey(req));
    if (!auth) return error("UNAUTHORIZED", "Unauthorized", 401);
    let { orgId } = body;
    const { tokenAddress, chainId, amount, targetAddress } = body;
    let membership: any = null;
    if (auth.userId) {
      const ensured = await ensureOrgContext(auth.userId, orgId);
      orgId = ensured.orgId;
      membership = ensured.membership;
    }
    if (!orgId) return error("INVALID_ORG", "orgId required");
    if (!membership) return error("FORBIDDEN", "Not part of org", 403);
    const balance = await ensureBalance("ORG", orgId, tokenAddress);
    if (balance.availableAmount.lt(amount)) return error("INSUFFICIENT_BALANCE", "Not enough balance", 400);
    await prisma.balance.update({
      where: { id: balance.id },
      data: {
        availableAmount: balance.availableAmount.minus(amount),
        pendingAmount: balance.pendingAmount.plus(amount),
      },
    });
    const payout = await prisma.payout.create({
      data: {
        orgId,
        amount: decimalFrom(amount),
        tokenAddress,
        chainId,
        targetAddress,
        status: "REQUESTED",
      },
    });
    return NextResponse.json({ payout });
  }

  // /api-keys (create)
  if (path === "api-keys") {
    const auth = (await requireAuth(req)) || (await requireApiKey(req));
    if (!auth) return error("UNAUTHORIZED", "Unauthorized", 401);
    const key = `ak_${uuid()}`;
    let { orgId } = body;
    const { scopes, expiresAt } = body;
    let membership: any = null;
    if (auth.userId) {
      const ensured = await ensureOrgContext(auth.userId, orgId ?? auth.orgId);
      orgId = ensured.orgId ?? orgId ?? auth.orgId;
      membership = ensured.membership;
    }
    if (body.orgId && !membership) return error("FORBIDDEN", "Not part of org", 403);
    const apiKey = await prisma.apiKey.create({
      data: {
        key,
        userId: auth.userId,
        orgId: orgId ?? auth.orgId,
        scopes: scopes ?? ["invoke"],
        expiresAt: expiresAt ? new Date(expiresAt) : null,
      },
    });
    return NextResponse.json({ apiKey: { ...apiKey, key } }, { status: 201 });
  }

  // /api-keys/revoke
  if (path === "api-keys/revoke") {
    const auth = (await requireAuth(req)) || (await requireApiKey(req));
    if (!auth) return error("UNAUTHORIZED", "Unauthorized", 401);
    const { id } = body;
    if (!id) return error("INVALID_BODY", "id required");
    const key = await prisma.apiKey.findUnique({ where: { id } });
    if (!key || (key.userId !== auth.userId && key.orgId !== auth.orgId))
      return error("NOT_FOUND", "ApiKey not found", 404);
    await prisma.apiKey.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  }

  // create webhook
  if (path === "webhooks") {
    const auth = await requireAuth(req);
    if (!auth) return error("UNAUTHORIZED", "Unauthorized", 401);
    let { orgId } = body;
    const { url, events, secret } = body;
    const ensured = await ensureOrgContext(auth.userId, orgId);
    orgId = ensured.orgId;
    if (!orgId || !url || !events || !secret) return error("INVALID_BODY", "orgId/url/events/secret required");
    if (!ensured.membership) return error("FORBIDDEN", "Not part of org", 403);
    const webhook = await prisma.webhookEndpoint.create({
      data: { orgId, url, events: events as any, secret },
    });
    return NextResponse.json({ webhook }, { status: 201 });
  }

  // webhook test trigger
  if (path === "webhooks/test") {
    const auth = await requireAuth(req);
    if (!auth) return error("UNAUTHORIZED", "Unauthorized", 401);
    const { orgId, event } = body;
    if (!orgId || !event) return error("INVALID_BODY", "orgId and event required");
    await sendWebhooks(orgId, event, { test: true, sentAt: new Date().toISOString() });
    return NextResponse.json({ ok: true });
  }

  return error("NOT_FOUND", "Route not found", 404);
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ slug?: string[] }> }) {
  const { slug = [] } = await params;
  const path = slug.join("/");
  const body = await parseBody(req);

  // payout state transitions
  if (path.startsWith("billing/payouts/")) {
    const auth = await requireAuth(req);
    if (!auth) return error("UNAUTHORIZED", "Unauthorized", 401);
    const payoutId = path.split("/")[2];
    const payout = await prisma.payout.findUnique({ where: { id: payoutId } });
    if (!payout) return error("NOT_FOUND", "Payout not found", 404);
    const scopedOrgOk = await hasOrgAccess(auth, payout.orgId);
    if (!scopedOrgOk) return error("FORBIDDEN", "Not part of organization", 403);
    const nextStatus: string = body.status;
    const txHash: string | undefined = body.txHash;
    const allowed = ["PROCESSING", "SENT", "FAILED", "CANCELED"];
    if (!allowed.includes(nextStatus)) return error("INVALID_STATUS", "Unsupported payout status");

    const balance = await ensureBalance("ORG", payout.orgId, payout.tokenAddress);
    const amount = decimalFrom(payout.amount);

    await prisma.$transaction(async tx => {
      if (nextStatus === "SENT") {
        await tx.balance.update({
          where: { id: balance.id },
          data: {
            pendingAmount: balance.pendingAmount.minus(amount),
          },
        });
      }
      if (nextStatus === "FAILED" || nextStatus === "CANCELED") {
        await tx.balance.update({
          where: { id: balance.id },
          data: {
            pendingAmount: balance.pendingAmount.minus(amount),
            availableAmount: balance.availableAmount.plus(amount),
          },
        });
      }
      await tx.payout.update({
        where: { id: payoutId },
        data: { status: nextStatus, txHash: txHash ?? payout.txHash },
      });
    });

    const updated = await prisma.payout.findUnique({ where: { id: payoutId } });
    return NextResponse.json({ payout: updated });
  }

  if (path.startsWith("agents/")) {
    const auth = await requireAuth(req);
    if (!auth) return error("UNAUTHORIZED", "Unauthorized", 401);
    const agentId = path.split("/")[1];
    const agent = await prisma.agent.findUnique({ where: { id: agentId }, include: { pricing: true } });
    if (!agent) return error("AGENT_NOT_FOUND", "Agent not found", 404);
    const scopedOrgOk = await hasOrgAccess(auth, agent.orgId);
    if (!scopedOrgOk) return error("FORBIDDEN", "Not part of organization", 403);
    const { pricing, ...rest } = body;
    const updatedAgent = await prisma.agent.update({ where: { id: agent.id }, data: rest });
    let updatedPricing = agent.pricing;
    if (pricing) {
      if (agent.pricing) {
        updatedPricing = await prisma.agentPricing.update({
          where: { agentId: agent.id },
          data: {
            pricePerCall: pricing.pricePerCall ? decimalFrom(pricing.pricePerCall) : agent.pricing.pricePerCall,
            tokenSymbol: pricing.tokenSymbol ?? agent.pricing.tokenSymbol,
            decimals: pricing.decimals ?? agent.pricing.decimals,
            freeCalls: pricing.freeCalls ?? agent.pricing.freeCalls,
            tierInfo: pricing.tierInfo ?? agent.pricing.tierInfo,
          },
        });
      }
    }
    return NextResponse.json({ agent: updatedAgent, pricing: updatedPricing });
  }

  // update api-key (status/scopes/expiresAt)
  if (path.startsWith("api-keys/")) {
    const auth = await requireAuth(req);
    if (!auth) return error("UNAUTHORIZED", "Unauthorized", 401);
    const keyId = path.split("/")[1];
    const key = await prisma.apiKey.findUnique({ where: { id: keyId } });
    if (!key || (key.userId !== auth.userId && key.orgId !== auth.orgId))
      return error("NOT_FOUND", "ApiKey not found", 404);
    const data: any = {};
    if (body.status) data.status = body.status;
    if (body.scopes !== undefined) data.scopes = body.scopes;
    if (body.expiresAt) data.expiresAt = new Date(body.expiresAt);
    const updated = await prisma.apiKey.update({ where: { id: keyId }, data });
    return NextResponse.json({ apiKey: updated });
  }

  // delete webhook
  if (path.startsWith("webhooks/")) {
    const auth = await requireAuth(req);
    if (!auth) return error("UNAUTHORIZED", "Unauthorized", 401);
    const webhookId = path.split("/")[1];
    const hook = await prisma.webhookEndpoint.findUnique({ where: { id: webhookId } });
    if (!hook) return error("NOT_FOUND", "Webhook not found", 404);
    const member = await prisma.membership.findFirst({ where: { orgId: hook.orgId, userId: auth.userId } });
    if (!member) return error("FORBIDDEN", "Not part of org", 403);
    const data: any = {};
    if (body.active !== undefined) data.active = body.active;
    if (body.url) data.url = body.url;
    if (body.events) data.events = body.events as any;
    if (body.secret) data.secret = body.secret;
    if (Object.keys(data).length === 0 && body.delete) {
      await prisma.webhookEndpoint.delete({ where: { id: webhookId } });
      return NextResponse.json({ ok: true });
    }
    const updated = await prisma.webhookEndpoint.update({ where: { id: webhookId }, data });
    return NextResponse.json({ webhook: updated });
  }

  // admin: agent review
  if (path.startsWith("admin/agents/")) {
    const auth = await requireAuth(req);
    if (!auth) return error("UNAUTHORIZED", "Unauthorized", 401);
    const agentId = path.split("/")[2];
    const { status } = body;
    const allowed = ["ACTIVE", "REJECTED", "REVIEWING", "PAUSED"];
    if (!allowed.includes(status)) return error("INVALID_STATUS", "Unsupported status");
    const updated = await prisma.agent.update({ where: { id: agentId }, data: { status } });
    return NextResponse.json({ agent: updated });
  }

  return error("NOT_FOUND", "Route not found", 404);
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ slug?: string[] }> }) {
  const { slug = [] } = await params;
  const path = slug.join("/");

  if (path.startsWith("agents/")) {
    const auth = await requireAuth(req);
    if (!auth) return error("UNAUTHORIZED", "Unauthorized", 401);
    const agentId = path.split("/")[1];
    const agent = await prisma.agent.findUnique({ where: { id: agentId } });
    if (!agent) return error("AGENT_NOT_FOUND", "Agent not found", 404);
    const scopedOrgOk = await hasOrgAccess(auth, agent.orgId);
    if (!scopedOrgOk) return error("FORBIDDEN", "Not part of organization", 403);
    await deleteAgentCascade(agentId);
    return NextResponse.json({ ok: true, agentId });
  }

  if (path.startsWith("admin/agents/")) {
    const auth = await requireAuth(req);
    if (!auth) return error("UNAUTHORIZED", "Unauthorized", 401);
    const agentId = path.split("/")[2];
    const agent = await prisma.agent.findUnique({ where: { id: agentId } });
    if (!agent) return error("AGENT_NOT_FOUND", "Agent not found", 404);
    if (!isSuperAdmin(auth.userId)) {
      const membership = await prisma.membership.findFirst({ where: { userId: auth.userId, orgId: agent.orgId } });
      const role = membership?.role?.toUpperCase();
      if (!membership || (role && role === "VIEWER")) return error("FORBIDDEN", "Not authorized to delete agent", 403);
    }
    await deleteAgentCascade(agentId);
    return NextResponse.json({ ok: true, agentId });
  }

  return error("NOT_FOUND", "Route not found", 404);
}
