import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { db } from "./db";
import { DEMO_ADMIN_LOGIN, DEMO_MODE } from "./config";
import { demoAccountAllowed } from "./demo-accounts";
import { RateLimiter, pickClientIp } from "./rate-limit";

const SESSION_COOKIE = "as_session";
const SESSION_DAYS = 14;

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function newToken(): string {
  return randomBytes(32).toString("base64url");
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

// A real bcrypt hash of a random value, so unknown emails cost the same time as wrong passwords.
let dummyHash: Promise<string> | null = null;
/** Runs a bcrypt comparison that always fails. Use when the account does not exist (no timing oracle). */
export async function burnPasswordCheck(password: string): Promise<false> {
  dummyHash ??= bcrypt.hash(randomBytes(16).toString("hex"), 12);
  await bcrypt.compare(password, await dummyHash);
  return false;
}

export async function createSession(userId: string): Promise<void> {
  const token = newToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 3600 * 1000);
  await db.session.create({ data: { userId, tokenHash: hashToken(token), expiresAt } });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    await db.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  }
  jar.delete(SESSION_COOKIE);
}

export type CurrentUser = {
  id: string;
  email: string;
  name: string;
  role: string;
  emailVerifiedAt: Date | null;
  universityEmailVerified: boolean;
  isDemo: boolean;
};

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  });
  if (!session || session.expiresAt < new Date()) return null;
  const u = session.user;
  // Demo accounts (seeded with a shared password) only work while DEMO_MODE="true".
  if (!demoAccountAllowed(u.isDemo, DEMO_MODE, u.role, DEMO_ADMIN_LOGIN)) return null;
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    emailVerifiedAt: u.emailVerifiedAt,
    universityEmailVerified: u.universityEmailVerified,
    isDemo: u.isDemo,
  };
}

/** For student pages: requires a signed-in user with a verified email. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!user.emailVerifiedAt) redirect("/verify");
  return user;
}

/** For admin pages and admin actions. Ordinary users get a 404-style redirect. */
export async function requireAdmin(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/dashboard");
  return user;
}

// In-memory rate limiting (per process). TODO(prod): use a shared store for multi-instance deployments.
export const limiter = new RateLimiter();

/** Records a hit and returns whether `key` is still within `limit` per window. */
export function rateLimit(key: string, limit = 8, windowMs = 10 * 60 * 1000): boolean {
  return limiter.consume(key, limit, windowMs);
}

/**
 * Client IP for rate limiting, or null when it cannot be determined safely.
 * Forwarding headers are client-controlled unless set by our own infrastructure, so:
 * - on Vercel, use the platform header `x-vercel-forwarded-for` (set by Vercel's edge);
 * - elsewhere, use X-Forwarded-For only with TRUSTED_PROXY_HOPS=N (number of proxies in
 *   front of the app), taking the Nth entry from the right;
 * - otherwise null: callers then rely on limits that do not depend on the IP.
 */
export async function clientIp(): Promise<string | null> {
  const h = await headers();
  if (process.env.VERCEL) {
    const v = h.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
    if (v) return v.slice(0, 64);
  }
  return pickClientIp(h.get("x-forwarded-for"), Number(process.env.TRUSTED_PROXY_HOPS ?? 0));
}
