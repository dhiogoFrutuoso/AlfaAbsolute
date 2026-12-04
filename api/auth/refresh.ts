import { recordSecurityLog } from '../_lib/audit.js';
import { getCollections } from '../_lib/db.js';
import { toPublicUser } from '../_lib/models.js';
import { AppError, withApiHandler } from '../_lib/security.js';
import { issueSession } from '../_lib/session.js';
import {
  REFRESH_TOKEN_COOKIE,
  clearAuthCookies,
  hashToken,
  parseCookies,
} from '../_lib/tokens.js';

export default withApiHandler(
  {
    methods: ['POST'],
    requireJsonBody: false,
    maxBodyBytes: 4 * 1024,
  },
  async (req, res) => {
    const cookies = parseCookies(req);
    const rawRefreshToken = cookies[REFRESH_TOKEN_COOKIE];

    if (!rawRefreshToken) {
      clearAuthCookies(res);
      throw new AppError(401, 'Sessão não encontrada.', 'NO_REFRESH_TOKEN');
    }

    const tokenHash = hashToken(rawRefreshToken);
    const { refreshTokens, users } = await getCollections();
    const storedToken = await refreshTokens.findOne({ tokenHash });

    if (!storedToken) {
      clearAuthCookies(res);
      throw new AppError(401, 'Sessão inválida.', 'INVALID_REFRESH_TOKEN');
    }

    // Reuse detection: if an already revoked refresh token is presented, revoke the entire token family
    if (storedToken.revokedAt !== null) {
      await refreshTokens.updateMany(
        { familyId: storedToken.familyId, revokedAt: null },
        { $set: { revokedAt: new Date() } },
      );

      await recordSecurityLog({
        req,
        event: 'REFRESH_TOKEN_REUSE',
        userId: storedToken.userId,
        metadata: { familyId: storedToken.familyId },
      });

      clearAuthCookies(res);
      throw new AppError(
        401,
        'Sessão revogada por motivos de segurança. Faça login novamente.',
        'REFRESH_TOKEN_REUSE',
      );
    }

    if (storedToken.expiresAt.getTime() <= Date.now()) {
      await refreshTokens.updateOne(
        { _id: storedToken._id },
        { $set: { revokedAt: new Date() } },
      );
      clearAuthCookies(res);
      throw new AppError(401, 'Sessão expirada. Faça login novamente.', 'REFRESH_EXPIRED');
    }

    const user = await users.findOne({ _id: storedToken.userId });
    if (!user) {
      await refreshTokens.updateMany(
        { userId: storedToken.userId, revokedAt: null },
        { $set: { revokedAt: new Date() } },
      );
      clearAuthCookies(res);
      throw new AppError(401, 'Conta indisponível.', 'ACCOUNT_INACTIVE');
    }

    if (user.isBlocked === true) {
      await refreshTokens.updateMany(
        { userId: storedToken.userId, revokedAt: null },
        { $set: { revokedAt: new Date() } },
      );
      clearAuthCookies(res);
      throw new AppError(
        403,
        'Sua conta foi bloqueada por motivos de segurança.',
        'ACCOUNT_BLOCKED',
      );
    }

    if (!user.isActive) {
      await refreshTokens.updateMany(
        { userId: storedToken.userId, revokedAt: null },
        { $set: { revokedAt: new Date() } },
      );
      clearAuthCookies(res);
      throw new AppError(401, 'Conta inativa ou indisponível.', 'ACCOUNT_INACTIVE');
    }

    // Atomic rotation: only one concurrent refresh can claim this token
    const now = new Date();
    const revokeResult = await refreshTokens.updateOne(
      { _id: storedToken._id, revokedAt: null },
      { $set: { revokedAt: now } },
    );

    if (revokeResult.modifiedCount === 0) {
      await refreshTokens.updateMany(
        { familyId: storedToken.familyId, revokedAt: null },
        { $set: { revokedAt: now } },
      );
      await recordSecurityLog({
        req,
        event: 'REFRESH_TOKEN_REUSE',
        userId: storedToken.userId,
        metadata: { familyId: storedToken.familyId, concurrentRace: true },
      });
      clearAuthCookies(res);
      throw new AppError(
        401,
        'Sessão revogada por motivos de segurança. Faça login novamente.',
        'REFRESH_TOKEN_REUSE',
      );
    }

    const { refreshTokenHash: newHash } = await issueSession(
      req,
      res,
      user,
      storedToken.familyId,
    );

    await refreshTokens.updateOne(
      { _id: storedToken._id },
      { $set: { replacedByHash: newHash } },
    );

    res.status(200).json({
      user: toPublicUser(user),
    });
  },
);
