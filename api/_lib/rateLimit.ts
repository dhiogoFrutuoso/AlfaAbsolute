import { getCollections } from './db.js';
import { getUpstashConfig } from './env.js';

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export interface RateLimitRule {
  key: string;
  limit: number;
  windowSeconds: number;
}

async function checkUpstashRateLimit(
  url: string,
  token: string,
  rule: RateLimitRule,
): Promise<RateLimitResult> {
  const response = await fetch(`${url}/pipeline`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify([
      ['INCR', rule.key],
      ['TTL', rule.key],
    ]),
  });

  if (!response.ok) {
    throw new Error(`Upstash pipeline failed with status ${response.status}`);
  }

  const results = (await response.json()) as Array<{ result?: number }>;
  const count = Number(results[0]?.result ?? 1);
  let ttl = Number(results[1]?.result ?? -1);

  if (count === 1 || ttl < 0) {
    await fetch(`${url}/expire/${encodeURIComponent(rule.key)}/${rule.windowSeconds}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    ttl = rule.windowSeconds;
  }

  const allowed = count <= rule.limit;
  return {
    allowed,
    remaining: Math.max(0, rule.limit - count),
    retryAfterSeconds: allowed ? 0 : Math.max(1, ttl),
  };
}

async function checkMongoRateLimit(rule: RateLimitRule): Promise<RateLimitResult> {
  const { rateLimits } = await getCollections();
  const now = new Date();
  const windowExpiresAt = new Date(now.getTime() + rule.windowSeconds * 1000);

  // Clean expired entry if TTL monitor hasn't purged it yet
  await rateLimits.deleteOne({ _id: rule.key, expiresAt: { $lte: now } });

  const updated = await rateLimits.findOneAndUpdate(
    { _id: rule.key },
    {
      $inc: { count: 1 },
      $setOnInsert: { expiresAt: windowExpiresAt },
    },
    { upsert: true, returnDocument: 'after' },
  );

  const count = updated?.count ?? 1;
  const expiresAt = updated?.expiresAt ?? windowExpiresAt;
  const retryAfterSeconds = Math.max(
    1,
    Math.ceil((expiresAt.getTime() - now.getTime()) / 1000),
  );
  const allowed = count <= rule.limit;

  return {
    allowed,
    remaining: Math.max(0, rule.limit - count),
    retryAfterSeconds: allowed ? 0 : retryAfterSeconds,
  };
}

/**
 * Serverless-safe distributed rate limiter.
 * Uses Upstash Redis REST when configured, with automatic fallback to MongoDB TTL collection.
 */
export async function checkRateLimit(rule: RateLimitRule): Promise<RateLimitResult> {
  const upstash = getUpstashConfig();
  if (upstash) {
    try {
      return await checkUpstashRateLimit(upstash.url, upstash.token, rule);
    } catch {
      // Fallback to MongoDB if Upstash is temporarily unavailable
    }
  }
  return checkMongoRateLimit(rule);
}

const PROGRESSIVE_LOCKOUT_STEPS_SECONDS = [
  120, // 5th failure: 2 minutes
  300, // 6th failure: 5 minutes
  900, // 7th failure: 15 minutes
  1800, // 8th+ failure: 30 minutes
];
const LOCKOUT_THRESHOLD = 5;
const LOCKOUT_RECORD_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export async function getEmailLockoutStatus(
  normalizedEmail: string,
): Promise<{ locked: boolean; retryAfterSeconds: number }> {
  const { loginLockouts } = await getCollections();
  const doc = await loginLockouts.findOne({ _id: normalizedEmail });
  if (!doc || !doc.lockedUntil) {
    return { locked: false, retryAfterSeconds: 0 };
  }

  const remainingMs = doc.lockedUntil.getTime() - Date.now();
  if (remainingMs <= 0) {
    return { locked: false, retryAfterSeconds: 0 };
  }

  return {
    locked: true,
    retryAfterSeconds: Math.ceil(remainingMs / 1000),
  };
}

export async function recordFailedLoginAttempt(
  normalizedEmail: string,
): Promise<{ locked: boolean; retryAfterSeconds: number; failedAttempts: number }> {
  const { loginLockouts } = await getCollections();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + LOCKOUT_RECORD_TTL_MS);

  const doc = await loginLockouts.findOneAndUpdate(
    { _id: normalizedEmail },
    {
      $inc: { failedAttempts: 1 },
      $set: { updatedAt: now, expiresAt },
      $setOnInsert: { lockedUntil: null },
    },
    { upsert: true, returnDocument: 'after' },
  );

  const failedAttempts = doc?.failedAttempts ?? 1;
  if (failedAttempts < LOCKOUT_THRESHOLD) {
    return { locked: false, retryAfterSeconds: 0, failedAttempts };
  }

  const stepIndex = Math.min(
    failedAttempts - LOCKOUT_THRESHOLD,
    PROGRESSIVE_LOCKOUT_STEPS_SECONDS.length - 1,
  );
  const lockSeconds = PROGRESSIVE_LOCKOUT_STEPS_SECONDS[stepIndex] ?? 1800;
  const lockedUntil = new Date(now.getTime() + lockSeconds * 1000);

  await loginLockouts.updateOne(
    { _id: normalizedEmail },
    { $set: { lockedUntil, updatedAt: now, expiresAt } },
  );

  return { locked: true, retryAfterSeconds: lockSeconds, failedAttempts };
}

export async function clearEmailLockout(normalizedEmail: string): Promise<void> {
  const { loginLockouts } = await getCollections();
  await loginLockouts.deleteOne({ _id: normalizedEmail });
}
