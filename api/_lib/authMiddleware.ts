import type { VercelRequest, VercelResponse } from '@vercel/node';
import { ObjectId } from 'mongodb';
import { recordSecurityLog } from './audit.js';
import { getCollections } from './db.js';
import type { UserDocument } from './models.js';
import { AppError } from './security.js';
import {
  ACCESS_TOKEN_COOKIE,
  clearAuthCookies,
  parseCookies,
  verifyAccessToken,
  type AccessTokenPayload,
} from './tokens.js';

export interface AuthenticatedContext {
  token: AccessTokenPayload;
  userId: ObjectId;
  user: UserDocument;
}

/**
 * Validates the HttpOnly Access Token JWT cookie AND checks MongoDB in real time
 * to immediately block any user with `isBlocked === true` or inactive status.
 */
export async function requireAuth(
  req: VercelRequest,
  res?: VercelResponse,
): Promise<AuthenticatedContext> {
  const cookies = parseCookies(req);
  const accessToken = cookies[ACCESS_TOKEN_COOKIE];

  if (!accessToken) {
    throw new AppError(401, 'Autenticação obrigatória.', 'UNAUTHENTICATED');
  }

  const payload = await verifyAccessToken(accessToken);
  if (!payload || !ObjectId.isValid(payload.sub)) {
    throw new AppError(401, 'Sessão expirada ou inválida.', 'INVALID_ACCESS_TOKEN');
  }

  const userId = new ObjectId(payload.sub);
  const { users } = await getCollections();
  const user = await users.findOne({ _id: userId });

  if (!user) {
    if (res) clearAuthCookies(res);
    throw new AppError(401, 'Sessão inválida.', 'ACCOUNT_NOT_FOUND');
  }

  if (user.isBlocked === true) {
    if (res) clearAuthCookies(res);
    throw new AppError(
      403,
      'Sua conta foi bloqueada por motivos de segurança.',
      'ACCOUNT_BLOCKED',
    );
  }

  if (!user.isActive) {
    if (res) clearAuthCookies(res);
    throw new AppError(401, 'Conta inativa.', 'ACCOUNT_INACTIVE');
  }

  return {
    token: payload,
    userId,
    user,
  };
}

/**
 * Chained after requireAuth: confirms in real time from MongoDB that the user
 * is active, not blocked, and holds role === 'admin'. Never trusts JWT claims alone.
 */
export async function requireAdmin(
  req: VercelRequest,
  res?: VercelResponse,
): Promise<UserDocument> {
  const auth = await requireAuth(req, res);
  const { user } = auth;

  if (!user.isActive || user.isBlocked === true || user.role !== 'admin') {
    await recordSecurityLog({
      req,
      event: 'ADMIN_ACCESS_DENIED',
      userId: auth.userId,
      email: auth.token.email,
      metadata: {
        tokenRole: auth.token.role,
        dbRole: user.role,
        isActive: user.isActive,
        isBlocked: Boolean(user.isBlocked),
      },
    });
    throw new AppError(403, 'Acesso restrito a administradores.', 'ADMIN_FORBIDDEN');
  }

  return user;
}
