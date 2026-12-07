import { sql } from "./neon";

/**
 * Fixed-window rate limiter shared across all serverless instances (backed by
 * `public.rate_limits`, created in migrations/0002_rate_limits.sql).
 *
 * If the table is unavailable (e.g. migration not yet applied) it degrades to a per-instance
 * in-memory limiter so requests are still bounded.
 */

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetInSec: number;
}

const memory = new Map<string, { count: number; windowStart: number }>();
const MAX_MEMORY_KEYS = 5000;

function memoryLimit(key: string, limit: number, windowStartMs: number): number {
  if (memory.size > MAX_MEMORY_KEYS) {
    for (const [k, v] of memory) if (v.windowStart < windowStartMs) memory.delete(k);
    if (memory.size > MAX_MEMORY_KEYS) memory.clear();
  }
  const entry = memory.get(key);
  if (!entry || entry.windowStart !== windowStartMs) {
    memory.set(key, { count: 1, windowStart: windowStartMs });
    return 1;
  }
  entry.count += 1;
  return entry.count;
}

export async function checkRateLimit(
  key: string,
  limit: number,
  windowSec: number,
): Promise<RateLimitResult> {
  const now = Date.now();
  const windowMs = windowSec * 1000;
  const windowStartMs = Math.floor(now / windowMs) * windowMs;
  const resetInSec = Math.max(1, Math.ceil((windowStartMs + windowMs - now) / 1000));

  let count: number;
  try {
    const rows = await sql`
      INSERT INTO public.rate_limits (key, window_start, count)
      VALUES (${key}, to_timestamp(${windowStartMs / 1000}), 1)
      ON CONFLICT (key, window_start)
      DO UPDATE SET count = public.rate_limits.count + 1
      RETURNING count;
    `;
    count = Number(rows[0]?.count ?? 1);

    // Opportunistic cleanup of old windows (~1% of calls)
    if (Math.random() < 0.01) {
      sql`DELETE FROM public.rate_limits WHERE window_start < now() - interval '1 day';`.catch(
        () => {},
      );
    }
  } catch {
    count = memoryLimit(key, limit, windowStartMs);
  }

  return {
    allowed: count <= limit,
    limit,
    remaining: Math.max(0, limit - count),
    resetInSec,
  };
}
