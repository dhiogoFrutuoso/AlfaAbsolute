import type { VercelRequest } from '@vercel/node';
import { ObjectId } from 'mongodb';
import { recordSecurityLog } from './audit.js';
import { getCollections } from './db.js';
import type { UserDocument } from './models.js';
import { AppError } from './security.js';
import { ACCESS_TOKEN_COOKIE, parseCookies, verifyAccessToken, type AccessTokenPayload } from './tokens.js';

export interface AuthenticatedContext {
  token: AccessTokenPayload;
  userId: ObjectId;
}

/**
 * Validates the HttpOnly Access Token JWT cookie and returns the authenticated identity.
 */
export async function requireAuth(req: VercelRequest): Promise<AuthenticatedContext> {
  const cookies = parseCookies(req);
  const accessToken = cookies[ACCESS_TOKEN_COOKIE];

  if (!accessToken) {
    throw new AppError(401, 'Autenticação obrigatória.', 'UNAUTHENTICATED');
  }

  const payload = await verifyAccessToken(accessToken);
  if (!payload || !ObjectId.isValid(payload.sub)) {
    throw new AppError(401, 'Sessão expirada ou inválida.', 'INVALID_ACCESS_TOKEN');
  }

  return {
    token: payload,
    userId: new ObjectId(payload.sub),
  };
}

/**
 * Chained after requireAuth: queries MongoDB in real time to verify that the user
 * still exists, is active, and holds role === 'admin'. Never trusts JWT claims alone.
 */
export async function requireAdmin(req: VercelRequest): Promise<UserDocument> {
  const auth = await requireAuth(req);
  const { users } = await getCollections();

  const user = await users.findOne({ _id: auth.userId });

  if (!user || !user.isActive || user.role !== 'admin') {
    await recordSecurityLog({
      req,
      event: 'ADMIN_ACCESS_DENIED',
      userId: auth.userId,
      email: auth.token.email,
      metadata: {
        tokenRole: auth.token.role,
        dbRole: user?.role ?? 'not_found',
        isActive: user?.isActive ?? false,
      },
    });
    throw new AppError(403, 'Acesso restrito a administradores.', 'ADMIN_FORBIDDEN');
  }

  await recordSecurityLog({
    req,
    event: 'ADMIN_ACCESS',
    userId: user._id,
    email: user.email,
    metadata: { method: req.method ?? 'GET' },
  });

  return user;
}
