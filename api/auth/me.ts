import { requireAuth } from '../_lib/authMiddleware';
import { getCollections } from '../_lib/db';
import { toPublicUser } from '../_lib/models';
import { AppError, withApiHandler } from '../_lib/security';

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
