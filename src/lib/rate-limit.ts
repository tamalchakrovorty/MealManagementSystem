/**
 * Small DB-backed rate limiter.
 *
 * Uses a single `rate_limits` table (see src/db/migrations/002_security.sql)
 * so limits are shared across processes/instances (works on Vercel and on a
 * single self-hosted box). Falls back to an in-memory counter if the database
 * is unavailable so that a transient DB hiccup cannot lock everybody out.
 */

import { queryOne } from "./db";

export interface RateLimitResult {
  allowed: boolean;
  /** Requests remaining in the current window (never negative). */
  remaining: number;
  /** Seconds until the window resets (0 when not limited). */
  retryAfter: number;
}

interface RateLimitRow {
  count: number;
  window_start: string | Date;
}

const memory = new Map<string, { count: number; start: number }>();

function memoryLimit(key: string, limit: number, windowSec: number): RateLimitResult {
  const now = Date.now();
  const windowMs = windowSec * 1000;
  const entry = memory.get(key);

  if (!entry || now - entry.start >= windowMs) {
    memory.set(key, { count: 1, start: now });
    return { allowed: true, remaining: Math.max(0, limit - 1), retryAfter: 0 };
  }

  entry.count += 1;
  const allowed = entry.count <= limit;
  return {
    allowed,
    remaining: Math.max(0, limit - entry.count),
    retryAfter: allowed ? 0 : Math.max(1, Math.ceil((entry.start + windowMs - now) / 1000)),
  };
}

/**
 * Increment the counter for `key` and report whether the call is allowed.
 * @param key   Unique bucket, e.g. `login:ip:1.2.3.4`.
 * @param limit Maximum number of calls allowed per window.
 * @param windowSec Window length in seconds.
 */
export async function rateLimit(
  key: string,
  limit: number,
  windowSec: number
): Promise<RateLimitResult> {
  try {
    const row = await queryOne<RateLimitRow>(
      `INSERT INTO rate_limits (key, count, window_start)
       VALUES ($1, 1, now())
       ON CONFLICT (key) DO UPDATE SET
         count = CASE
           WHEN rate_limits.window_start < now() - ($2 * interval '1 second') THEN 1
           ELSE rate_limits.count + 1
         END,
         window_start = CASE
           WHEN rate_limits.window_start < now() - ($2 * interval '1 second') THEN now()
           ELSE rate_limits.window_start
         END
       RETURNING count, window_start`,
      [key, windowSec]
    );

    if (!row) return { allowed: true, remaining: limit, retryAfter: 0 };

    const start = new Date(row.window_start).getTime();
    const elapsed = Math.max(0, (Date.now() - start) / 1000);
    const allowed = Number(row.count) <= limit;

    return {
      allowed,
      remaining: Math.max(0, limit - Number(row.count)),
      retryAfter: allowed ? 0 : Math.max(1, Math.ceil(windowSec - elapsed)),
    };
  } catch {
    // DB unavailable or table missing: degrade gracefully to per-process limits.
    return memoryLimit(key, limit, windowSec);
  }
}

/** Best-effort client IP resolution (Cloudflare, common proxies, fallback). */
export function clientIp(request: Request): string {
  const headers = request.headers;
  const cf = headers.get("cf-connecting-ip");
  if (cf) return cf.trim();
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  const real = headers.get("x-real-ip");
  if (real) return real.trim();
  return "unknown";
}

/** Convenience helper: build a JSON 429 response payload. */
export function rateLimitPayload(retryAfter: number) {
  return {
    error: "Too many attempts. Please try again later.",
    retryAfter,
    status: 429 as const,
  };
}

/** Periodically trim in-memory buckets so the fallback can't grow unbounded. */
export function pruneMemory(now = Date.now()) {
  for (const [key, entry] of memory) {
    if (now - entry.start > 60 * 60 * 1000) memory.delete(key);
  }
}