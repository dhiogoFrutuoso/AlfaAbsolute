import { MongoServerError, ObjectId } from 'mongodb';
import { recordSecurityLog } from '../_lib/audit.js';
import { getCollections } from '../_lib/db.js';
import { CURRENT_TERMS_VERSION, toPublicUser, type UserDocument } from '../_lib/models.js';
import { hashPassword } from '../_lib/password.js';
import { checkRateLimit } from '../_lib/rateLimit.js';
import { verifyRecaptchaV3 } from '../_lib/recaptcha.js';
import { getClientIp, stripUnsafeMongoKeys } from '../_lib/sanitize.js';
import { AppError, withApiHandler } from '../_lib/security.js';
import { issueSession } from '../_lib/session.js';
import { registerSchema } from '../_lib/validation.js';

export default withApiHandler(
  {
    methods: ['POST'],
    requireJsonBody: true,
    maxBodyBytes: 10 * 1024,
  },
  async (req, res) => {
    const ip = getClientIp(req);

    // Strict registration rate limit: max 3 per hour per IP
    const registerLimit = await checkRateLimit({
      key: `rl:register:${ip}`,
      limit: 3,
      windowSeconds: 60 * 60,
    });

    if (!registerLimit.allowed) {
      res.setHeader('Retry-After', String(registerLimit.retryAfterSeconds));
      await recordSecurityLog({
        req,
        event: 'RATE_LIMIT_EXCEEDED',
        metadata: { scope: 'register' },
      });
      throw new AppError(
        429,
        'Limite de cadastros atingido. Tente novamente mais tarde.',
        'REGISTER_RATE_LIMITED',
      );
    }

    const sanitizedBody = stripUnsafeMongoKeys(req.body);
    const { username, email, password, recaptchaToken } = registerSchema.parse(sanitizedBody);

    const recaptcha = await verifyRecaptchaV3(recaptchaToken, 'register', ip);
    if (!recaptcha.valid) {
      await recordSecurityLog({
        req,
        event: 'RECAPTCHA_FAILED',
        email,
        metadata: {
          expectedAction: 'register',
          reason: recaptcha.reason ?? 'invalid',
          score: recaptcha.score,
        },
      });
      throw new AppError(
        403,
        'Falha na verificação de segurança. Recarregue a página e tente novamente.',
        'RECAPTCHA_FAILED',
      );
    }

    const { users, authEvents } = await getCollections();
    const normalizedEmail = email.toLowerCase();
    const usernameLower = username.toLowerCase();

    const existing = await users.findOne(
      {
        $or: [{ email: normalizedEmail }, { usernameLower }],
      },
      { projection: { _id: 1, email: 1, usernameLower: 1 } },
    );

    if (existing) {
      const conflictMessage =
        existing.usernameLower === usernameLower && existing.email !== normalizedEmail
          ? 'Este nome de usuário não está disponível.'
          : 'Não foi possível concluir o cadastro com os dados informados.';
      throw new AppError(409, conflictMessage, 'ACCOUNT_CONFLICT');
    }

    const passwordHash = await hashPassword(password);
    const now = new Date();

    // Mass-assignment safe: exclusively assign validated fields and strict default role
    const newUser: UserDocument = {
      _id: new ObjectId(),
      username,
      usernameLower,
      email: normalizedEmail,
      passwordHash,
      role: 'user',
      isActive: true,
      isBlocked: false,
      blockedAt: null,
      termsAccepted: true,
      termsVersion: CURRENT_TERMS_VERSION,
      termsAcceptedAt: now,
      lastTermsAcceptedAt: now,
      createdAt: now,
      updatedAt: now,
      lastLoginAt: now,
    };

    try {
      await users.insertOne(newUser);
    } catch (error: unknown) {
      if (error instanceof MongoServerError && error.code === 11000) {
        throw new AppError(
          409,
          'Não foi possível concluir o cadastro com os dados informados.',
          'ACCOUNT_CONFLICT',
        );
      }
      throw error;
    }

    await authEvents.insertOne({
      type: 'register',
      userId: newUser._id,
      isNewUserLogin: true,
      createdAt: now,
    });

    await issueSession(req, res, newUser);

    await recordSecurityLog({
      req,
      event: 'REGISTER_SUCCESS',
      userId: newUser._id,
      email: newUser.email,
      metadata: { recaptchaScore: recaptcha.score, termsVersion: CURRENT_TERMS_VERSION },
    });

    res.status(201).json({
      user: toPublicUser(newUser),
    });
  },
);
