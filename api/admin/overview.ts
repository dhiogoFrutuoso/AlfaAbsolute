import { requireAdmin } from '../_lib/authMiddleware.js';
import { getCollections } from '../_lib/db.js';
import { toPublicUser } from '../_lib/models.js';
import { withApiHandler } from '../_lib/security.js';

/**
 * Base admin endpoint protected by requireAuth + real-time MongoDB requireAdmin check.
 * Designed as a modular entry point for future administrative features.
 */
export default withApiHandler(
  {
    methods: ['GET'],
    requireJsonBody: false,
  },
  async (req, res) => {
    const adminUser = await requireAdmin(req);
    const { users, refreshTokens, securityLogs } = await getCollections();

    const now = new Date();
    const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const [totalUsers, activeAdmins, activeSessions, securityEvents24h, recentEvents] =
      await Promise.all([
        users.countDocuments({}),
        users.countDocuments({ role: 'admin', isActive: true }),
        refreshTokens.countDocuments({ revokedAt: null, expiresAt: { $gt: now } }),
        securityLogs.countDocuments({ createdAt: { $gte: last24h } }),
        securityLogs
          .find(
            {},
            {
              projection: {
                _id: 1,
                event: 1,
                email: 1,
                ip: 1,
                path: 1,
                createdAt: 1,
              },
            },
          )
          .sort({ createdAt: -1 })
          .limit(10)
          .toArray(),
      ]);

    res.status(200).json({
      status: 'ok',
      timestamp: now.toISOString(),
      admin: toPublicUser(adminUser),
      metrics: {
        totalUsers,
        activeAdmins,
        activeSessions,
        securityEvents24h,
      },
      recentSecurityEvents: recentEvents.map((entry) => ({
        id: entry._id?.toHexString() ?? '',
        event: entry.event,
        email: entry.email,
        ip: entry.ip,
        path: entry.path,
        createdAt: entry.createdAt.toISOString(),
      })),
    });
  },
);
