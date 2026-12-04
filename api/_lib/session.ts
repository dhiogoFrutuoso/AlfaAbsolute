import type { VercelRequest, VercelResponse } from '@vercel/node';
import { ObjectId } from 'mongodb';
import { getCollections } from './db.js';
import type { UserDocument } from './models.js';
import { getClientIp, getUserAgent } from './sanitize.js';
import {
  REFRESH_TOKEN_TTL_SECONDS,
  generateOpaqueToken,
  generateTokenFamilyId,
  hashToken,
  setAuthCookies,
  signAccessToken,
} from './tokens.js';

export async function issueSession(
  req: VercelRequest,
  res: VercelResponse,
  user: UserDocument,
  existingFamilyId?: string,
): Promise<{ refreshTokenHash: string; familyId: string }> {
  const { refreshTokens } = await getCollections();

  const familyId = existingFamilyId ?? generateTokenFamilyId();
  const rawRefreshToken = generateOpaqueToken();
  const refreshTokenHash = hashToken(rawRefreshToken);

  const now = new Date();
  const expiresAt = new Date(now.getTime() + REFRESH_TOKEN_TTL_SECONDS * 1000);

  await refreshTokens.insertOne({
    _id: new ObjectId(),
    userId: user._id,
    familyId,
    tokenHash: refreshTokenHash,
    createdAt: now,
    expiresAt,
    revokedAt: null,
    replacedByHash: null,
    ip: getClientIp(req),
    userAgent: getUserAgent(req),
  });

  const accessToken = await signAccessToken({
    sub: user._id.toHexString(),
    role: user.role,
    username: user.username,
    email: user.email,
  });

  setAuthCookies(res, accessToken, rawRefreshToken);

  return { refreshTokenHash, familyId };
}
