import { createHash } from 'node:crypto';
import { ObjectId } from 'mongodb';
import { getCollections } from '../_lib/db.js';
import { getRequiredEnv } from '../_lib/env.js';
import { checkRateLimit } from '../_lib/rateLimit.js';
import { getClientIp, getUserAgent, stripUnsafeMongoKeys } from '../_lib/sanitize.js';
import { AppError, withApiHandler } from '../_lib/security.js';
import { visitEventSchema, whatsappClickSchema } from '../_lib/validation.js';

const BOT_USER_AGENT_REGEX =
  /bot|crawler|spider|slurp|facebookexternalhit|whatsapp|instagram|twitterbot|linkedinbot|slackbot|telegrambot|discordbot|headlesschrome|phantomjs|lighthouse|pingdom|uptime/i;

function getBrazilDayKey(date: Date): string {
  // Format YYYY-MM-DD in UTC-3 (America/Sao_Paulo) for consistent daily unique visitors
  const shifted = new Date(date.getTime() - 3 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 10);
}

function buildAnonymousVisitorHash(ip: string, userAgent: string, dayKey: string): string {
  const secret = getRequiredEnv('JWT_ACCESS_SECRET');
  const dailySalt = createHash('sha256').update(`${secret}|visit-salt|${dayKey}`).digest('hex');
  return createHash('sha256')
    .update(`${ip}|${userAgent}|${dailySalt}`)
    .digest('hex');
}

function parseJsonBody(rawBody: unknown): unknown {
  if (typeof rawBody === 'string') {
    try {
      return JSON.parse(rawBody);
    } catch {
      throw new AppError(400, 'Corpo JSON inválido.', 'INVALID_JSON');
    }
  }
  return rawBody;
}

export default withApiHandler(
  {
    methods: ['POST'],
    requireJsonBody: false, // Allows navigator.sendBeacon with JSON Blob/text
    maxBodyBytes: 8 * 1024,
  },
  async (req, res) => {
    const action = typeof req.query.action === 'string' ? req.query.action : '';
    const ip = getClientIp(req);
    const userAgent = getUserAgent(req);

    if (action === 'visit') {
      const limit = await checkRateLimit({
        key: `rl:analytics:visit:${ip}`,
        limit: 60,
        windowSeconds: 60,
      });

      if (!limit.allowed) {
        res.setHeader('Retry-After', String(limit.retryAfterSeconds));
        throw new AppError(429, 'Limite de requisições atingido.', 'RATE_LIMIT_EXCEEDED');
      }

      // Basic anti-bot filter
      if (!userAgent || userAgent === 'unknown' || BOT_USER_AGENT_REGEX.test(userAgent)) {
        res.status(204).end();
        return;
      }

      const body = stripUnsafeMongoKeys(parseJsonBody(req.body));
      const { path } = visitEventSchema.parse(body);

      // Never record admin routes
      const normalizedPath = path.startsWith('/') ? path : `/${path}`;
      if (normalizedPath.startsWith('/escritorio') || normalizedPath.startsWith('/admin')) {
        res.status(204).end();
        return;
      }

      const now = new Date();
      const dayKey = getBrazilDayKey(now);
      const visitorHash = buildAnonymousVisitorHash(ip, userAgent, dayKey);

      const { siteVisits } = await getCollections();
      await siteVisits.insertOne({
        path: normalizedPath.slice(0, 200),
        visitorHash,
        dayKey,
        createdAt: now,
      });

      res.status(204).end();
      return;
    }

    if (action === 'whatsapp-click') {
      const limit = await checkRateLimit({
        key: `rl:analytics:wa:${ip}`,
        limit: 40,
        windowSeconds: 60,
      });

      if (!limit.allowed) {
        res.setHeader('Retry-After', String(limit.retryAfterSeconds));
        throw new AppError(429, 'Limite de requisições atingido.', 'RATE_LIMIT_EXCEEDED');
      }

      const body = stripUnsafeMongoKeys(parseJsonBody(req.body));
      const parsed = whatsappClickSchema.parse(body);

      const rawIds = [
        ...(parsed.productId ? [parsed.productId] : []),
        ...(parsed.productIds ?? []),
      ];
      const uniqueValidIds = Array.from(new Set(rawIds)).filter((id) => ObjectId.isValid(id));

      if (uniqueValidIds.length === 0) {
        throw new AppError(400, 'Nenhum produto válido informado.', 'INVALID_PRODUCT_ID');
      }

      const objectIds = uniqueValidIds.map((id) => new ObjectId(id));
      const { products, whatsappClicks } = await getCollections();

      const existingProducts = await products
        .find({ _id: { $in: objectIds } }, { projection: { _id: 1 } })
        .toArray();

      if (existingProducts.length === 0) {
        res.status(204).end();
        return;
      }

      const now = new Date();
      await whatsappClicks.insertMany(
        existingProducts.map((product) => ({
          productId: product._id,
          source: parsed.source,
          createdAt: now,
        })),
      );

      res.status(204).end();
      return;
    }

    throw new AppError(404, 'Endpoint de analytics não encontrado.', 'NOT_FOUND');
  },
);
