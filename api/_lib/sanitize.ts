import type { VercelRequest } from '@vercel/node';

const SENSITIVE_KEY_PATTERN =
  /pass(word)?|token|secret|cookie|authorization|jwt|refresh|recaptcha|hash/i;

/**
 * Detects any object key containing MongoDB operators ($) or dot-notation (.)
 * recursively to block NoSQL injection attempts before validation or DB access.
 */
export function hasUnsafeMongoKeys(value: unknown, depth = 0): boolean {
  if (depth > 12 || value === null || typeof value !== 'object') {
    return false;
  }

  if (Array.isArray(value)) {
    return value.some((item) => hasUnsafeMongoKeys(item, depth + 1));
  }

  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (key.startsWith('$') || key.includes('.') || key === '__proto__' || key === 'constructor' || key === 'prototype') {
      return true;
    }
    if (hasUnsafeMongoKeys(record[key], depth + 1)) {
      return true;
    }
  }
  return false;
}

/**
 * Recursively strips unsafe MongoDB keys ($ / .) as defense-in-depth.
 */
export function stripUnsafeMongoKeys<T>(value: T, depth = 0): T {
  if (depth > 12 || value === null || typeof value !== 'object') {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => stripUnsafeMongoKeys(item, depth + 1)) as unknown as T;
  }

  const clean: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    if (key.startsWith('$') || key.includes('.') || key === '__proto__' || key === 'constructor' || key === 'prototype') {
      continue;
    }
    clean[key] = stripUnsafeMongoKeys(val, depth + 1);
  }
  return clean as T;
}

/**
 * Masks sensitive fields (passwords, tokens, cookies, etc.) before writing audit logs.
 */
export function maskSensitiveData(
  input: Record<string, unknown>,
  depth = 0,
): Record<string, unknown> {
  if (depth > 6) return {};
  const result: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(input)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      result[key] = '[REDACTED]';
      continue;
    }

    if (value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date)) {
      result[key] = maskSensitiveData(value as Record<string, unknown>, depth + 1);
    } else if (typeof value === 'string' && value.length > 256) {
      result[key] = `${value.slice(0, 256)}…`;
    } else {
      result[key] = value;
    }
  }

  return result;
}

/**
 * Checks for HTTP Parameter Pollution (duplicate query string keys).
 * Ignores Vercel's internal catch-all route parameter (`slug` / `...slug`).
 */
export function hasDuplicateQueryParams(req: VercelRequest): boolean {
  const query = req.query;
  if (query && typeof query === 'object') {
    for (const [key, val] of Object.entries(query)) {
      if (key === 'slug' || key === '...slug' || key === '__route') {
        continue;
      }
      if (Array.isArray(val)) {
        return true;
      }
    }
  }

  const rawUrl = req.url ?? '';
  const queryIndex = rawUrl.indexOf('?');
  if (queryIndex !== -1) {
    const params = new URLSearchParams(rawUrl.slice(queryIndex + 1));
    const seen = new Set<string>();
    for (const key of params.keys()) {
      if (key === '...slug' || key === 'slug') {
        continue;
      }
      if (seen.has(key)) {
        return true;
      }
      seen.add(key);
    }
  }

  return false;
}

export function getClientIp(req: VercelRequest): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  if (Array.isArray(forwarded) && forwarded[0]) {
    return forwarded[0].trim();
  }
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

export function getUserAgent(req: VercelRequest): string {
  const ua = req.headers['user-agent'];
  if (typeof ua === 'string') {
    return ua.slice(0, 256);
  }
  return 'unknown';
}
