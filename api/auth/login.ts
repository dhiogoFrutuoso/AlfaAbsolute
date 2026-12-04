import { recordSecurityLog } from '../_lib/audit.js';
import { getCollections } from '../_lib/db.js';
import { CURRENT_TERMS_VERSION, toPublicUser } from '../_lib/models.js';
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
import { clearAuthCookies } from '../_lib/tokens.js';
import { loginSchema } from '../_lib/validation.js';

const GENERIC_AUTH_ERROR = 'E-mail ou senha inválidos.';
const NEW_USER_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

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

    const { users, authEvents } = await getCollections();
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

    if (user.isBlocked === true) {
      await verifyDummyPassword(password);
      clearAuthCookies(res);
      await recordSecurityLog({
        req,
        event: 'BLOCKED_ACCOUNT_LOGIN',
        userId: user._id,
        email: user.email,
        metadata: { reason: 'account_blocked' },
      });
      throw new AppError(
        403,
        'Esta conta foi bloqueada. Entre em contato pelo WhatsApp oficial.',
        'ACCOUNT_BLOCKED',
      );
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
      {
        $set: {
          lastLoginAt: now,
          updatedAt: now,
          termsAccepted: true,
          termsVersion: CURRENT_TERMS_VERSION,
          termsAcceptedAt: user.termsAcceptedAt ?? now,
          lastTermsAcceptedAt: now,
        },
      },
    );

    const isNewUserLogin = now.getTime() - user.createdAt.getTime() <= NEW_USER_WINDOW_MS;
    await authEvents.insertOne({
      type: 'login',
      userId: user._id,
      isNewUserLogin,
      createdAt: now,
    });

    await issueSession(req, res, user);

    await recordSecurityLog({
      req,
      event: 'LOGIN_SUCCESS',
      userId: user._id,
      email: user.email,
      metadata: { recaptchaScore: recaptcha.score, termsVersion: CURRENT_TERMS_VERSION },
    });

    res.status(200).json({
      user: toPublicUser(user),
    });
  },
);
