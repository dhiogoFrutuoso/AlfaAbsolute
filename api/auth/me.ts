import { requireAuth } from '../_lib/authMiddleware.js';
import { toPublicUser } from '../_lib/models.js';
import { withApiHandler } from '../_lib/security.js';

export default withApiHandler(
  {
    methods: ['GET'],
    requireJsonBody: false,
  },
  async (req, res) => {
    const auth = await requireAuth(req, res);

    res.status(200).json({
      user: toPublicUser(auth.user),
    });
  },
);
