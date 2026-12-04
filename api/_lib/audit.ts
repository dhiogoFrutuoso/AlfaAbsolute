import type { VercelRequest } from '@vercel/node';
import type { ObjectId } from 'mongodb';
import { getCollections } from './db.js';
import type { SecurityEventType } from './models.js';
import { getClientIp, getUserAgent, maskSensitiveData } from './sanitize.js';

const SECURITY_LOG_TTL_MS = 90 * 24 * 60 * 60 * 1000; // 90 days

export interface SecurityLogParams {
  req: VercelRequest;
  event: SecurityEventType;
  userId?: ObjectId | null;
  email?: string | null;
  metadata?: Record<string, unknown>;
}

/**
 * Records a security audit log entry into MongoDB `security_logs` with TTL,
 * automatically masking any sensitive fields (passwords, tokens, cookies).
 */
export async function recordSecurityLog(params: SecurityLogParams): Promise<void> {
  try {
    const { securityLogs } = await getCollections();
    const now = new Date();
    const path = (params.req.url ?? '').split('?')[0] || 'unknown';

    await securityLogs.insertOne({
      event: params.event,
      userId: params.userId ?? null,
      email: params.email ?? null,
      ip: getClientIp(params.req),
      userAgent: getUserAgent(params.req),
      path,
      metadata: params.metadata ? maskSensitiveData(params.metadata) : {},
      createdAt: now,
      expiresAt: new Date(now.getTime() + SECURITY_LOG_TTL_MS),
    });
  } catch {
    // Audit logging should never crash the request flow
  }
}
