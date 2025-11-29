import { prisma } from "./prisma";
import jwt from "jsonwebtoken";

type Request = {
  headers: Record<string, any>;
  cookies?: Record<string, any>;
  [key: string]: any;
};
type Response = any;
type NextFunction = () => void;

const JWT_SECRET = process.env.JWT_SECRET || "dev-secret";
const DISABLE_AUTH = (process.env.DISABLE_AUTH || "false").toLowerCase() === "true";
const TOKEN_EXPIRY = "1h";

export type AuthContext = {
  userId: string;
  orgId?: string;
};

export function signAccessToken(payload: AuthContext) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: TOKEN_EXPIRY });
}

export function signRefreshToken(payload: AuthContext) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: "7d" });
}

export async function authMiddleware(req: Request, _res: Response, next: NextFunction) {
  if (DISABLE_AUTH) {
    (req as any).auth = { userId: "dev-user", orgId: req.headers["x-org-id"] as string | undefined };
    return next();
  }
  const header = req.headers.authorization;
  const apiKey = req.headers["x-api-key"] as string | undefined;

  if (header?.startsWith("Bearer ")) {
    const token = header.slice(7);
    try {
      const decoded = jwt.verify(token, JWT_SECRET) as AuthContext;
      (req as any).auth = decoded;
      return next();
    } catch {
      // ignore; will continue to apiKey
    }
  }

  if (apiKey) {
    const key = await prisma.apiKey.findUnique({ where: { key: apiKey } });
    if (key) {
      (req as any).auth = { userId: key.userId ?? "", orgId: key.orgId ?? undefined };
      return next();
    }
  }

  return next();
}

export function requireAuth(req: Request) {
  if (DISABLE_AUTH) {
    return ((req as any).auth as AuthContext) || { userId: "dev-user" };
  }
  const auth = (req as any).auth as AuthContext | undefined;
  if (!auth || !auth.userId) {
    const err = new Error("Unauthorized");
    (err as any).status = 401;
    throw err;
  }
  return auth;
}
