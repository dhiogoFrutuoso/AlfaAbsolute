import { recordSecurityLog } from '../_lib/audit.js';
import { getCollections } from '../_lib/db.js';
import { withApiHandler } from '../_lib/security.js';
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

    if (rawRefreshToken) {
      const tokenHash = hashToken(rawRefreshToken);
      const { refreshTokens } = await getCollections();
      const storedToken = await refreshTokens.findOne({ tokenHash });

      if (storedToken) {
        await refreshTokens.updateMany(
          { familyId: storedToken.familyId, revokedAt: null },
          { $set: { revokedAt: new Date() } },
        );

        await recordSecurityLog({
          req,
          event: 'LOGOUT',
          userId: storedToken.userId,
          metadata: { familyId: storedToken.familyId },
        });
      }
    }

    clearAuthCookies(res);
    res.status(200).json({ ok: true });
  },
);
