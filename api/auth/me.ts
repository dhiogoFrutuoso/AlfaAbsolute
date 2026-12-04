import { requireAuth } from '../_lib/authMiddleware.js';
import { getCollections } from '../_lib/db.js';
import { toPublicUser } from '../_lib/models.js';
import { AppError, withApiHandler } from '../_lib/security.js';

export default withApiHandler(
  {
    methods: ['GET'],
    requireJsonBody: false,
  },
  async (req, res) => {
    const auth = await requireAuth(req);
    const { users } = await getCollections();

    const user = await users.findOne({ _id: auth.userId });
    if (!user || !user.isActive) {
      throw new AppError(401, 'Sessão inválida.', 'ACCOUNT_INACTIVE');
    }

    res.status(200).json({
      user: toPublicUser(user),
    });
  },
);
