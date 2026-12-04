import { recordSecurityLog } from '../_lib/audit.js';
import { getCollections } from '../_lib/db.js';
import { toPublicUser } from '../_lib/models.js';
import { verifyDummyPassword, verifyPassword } from '../_lib/password.js';
import {
  checkRateLimit,
  clearEmailLockout,
  getEmailLockoutStatus,
  recordFailedLoginAttempt,
} from '../_lib/rateLimit.js';
import { verifyRecaptchaV3 } from '../_lib/recaptcha.js';
import { getClientIp, stripUnsafeMongoKeys } from '../_lib/sanitize.js';
import { AppError, withApiHandler } from '../_lib/security.js';
import { issueSession } from '../_lib/session.js';
import { loginSchema } from '../_lib/validation.js';

const GENERIC_AUTH_ERROR = 'E-mail ou senha inválidos.';

export default withApiHandler(
  {
    methods: ['POST'],
    requireJsonBody: true,
    maxBodyBytes: 10 * 1024,
  },
  async (req, res) => {
    const ip = getClientIp(req);

    // Strict login IP rate limit: max 5 attempts per 15 minutes
    const ipLimit = await checkRateLimit({
      key: `rl:login:ip:${ip}`,
      limit: 5,
      windowSeconds: 15 * 60,
    });

    if (!ipLimit.allowed) {
      res.setHeader('Retry-After', String(ipLimit.retryAfterSeconds));
      await recordSecurityLog({
        req,
        event: 'RATE_LIMIT_EXCEEDED',
        metadata: { scope: 'login_ip' },
      });
      throw new AppError(
        429,
        'Muitas tentativas de acesso. Aguarde alguns minutos e tente novamente.',
        'LOGIN_RATE_LIMITED',
      );
    }

    const sanitizedBody = stripUnsafeMongoKeys(req.body);
    const { email, password, recaptchaToken } = loginSchema.parse(sanitizedBody);
    const normalizedEmail = email.toLowerCase();

    // Progressive lockout per email
    const lockout = await getEmailLockoutStatus(normalizedEmail);
    if (lockout.locked) {
      res.setHeader('Retry-After', String(lockout.retryAfterSeconds));
      await recordSecurityLog({
        req,
        event: 'LOGIN_LOCKED',
        email: normalizedEmail,
        metadata: { retryAfterSeconds: lockout.retryAfterSeconds },
      });
      throw new AppError(
        429,
        'Acesso temporariamente bloqueado por excesso de tentativas. Aguarde alguns minutos.',
        'ACCOUNT_TEMPORARILY_LOCKED',
      );
    }

    const recaptcha = await verifyRecaptchaV3(recaptchaToken, 'login', ip);
    if (!recaptcha.valid) {
      await recordSecurityLog({
        req,
        event: 'RECAPTCHA_FAILED',
        email: normalizedEmail,
        metadata: {
          expectedAction: 'login',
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

    const { users } = await getCollections();
    const user = await users.findOne({ email: normalizedEmail });

    // Timing-attack & enumeration protection: always execute bcrypt comparison
    if (!user || !user.isActive) {
      await verifyDummyPassword(password);
      const failure = await recordFailedLoginAttempt(normalizedEmail);
      await recordSecurityLog({
        req,
        event: 'LOGIN_FAILED',
        email: normalizedEmail,
        metadata: {
          reason: user ? 'account_inactive' : 'invalid_credentials',
          failedAttempts: failure.failedAttempts,
        },
      });
      throw new AppError(401, GENERIC_AUTH_ERROR, 'INVALID_CREDENTIALS');
    }

    const passwordValid = await verifyPassword(password, user.passwordHash);
    if (!passwordValid) {
      const failure = await recordFailedLoginAttempt(normalizedEmail);
      await recordSecurityLog({
        req,
        event: 'LOGIN_FAILED',
        userId: user._id,
        email: normalizedEmail,
        metadata: {
          reason: 'invalid_credentials',
          failedAttempts: failure.failedAttempts,
          locked: failure.locked,
        },
      });
      throw new AppError(401, GENERIC_AUTH_ERROR, 'INVALID_CREDENTIALS');
    }

    await clearEmailLockout(normalizedEmail);

    const now = new Date();
    await users.updateOne(
      { _id: user._id },
      { $set: { lastLoginAt: now, updatedAt: now } },
    );

    await issueSession(req, res, user);

    await recordSecurityLog({
      req,
      event: 'LOGIN_SUCCESS',
      userId: user._id,
      email: user.email,
      metadata: { recaptchaScore: recaptcha.score },
    });

    res.status(200).json({
      user: toPublicUser(user),
    });
  },
);
