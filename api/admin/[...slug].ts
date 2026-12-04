import type { VercelRequest, VercelResponse } from '@vercel/node';
import { ObjectId } from 'mongodb';
import { recordSecurityLog } from '../_lib/audit.js';
import { requireAdmin } from '../_lib/authMiddleware.js';
import { getCollections } from '../_lib/db.js';
import {
  isProductOfferExpired,
  toPublicUser,
  type ProductDocument,
  type SecurityEventType,
} from '../_lib/models.js';
import { stripUnsafeMongoKeys } from '../_lib/sanitize.js';
import { AppError, withApiHandler } from '../_lib/security.js';
import {
  blockUserSchema,
  featuredProductsSchema,
  normalizeCustomCategoryName,
  productInputSchema,
  updateProductStatusSchema,
  validateWebpDataUrl,
  type ProductInput,
} from '../_lib/validation.js';

const FOUR_MB = 4 * 1024 * 1024;
const TEN_KB = 10 * 1024;

function getAdminSegments(req: VercelRequest): string[] {
  const pathname = (req.url ?? '').split('?')[0] ?? '';
  const stripped = pathname.replace(/^\/api\/admin\/?/, '');
  if (stripped) {
    return stripped
      .split('/')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  const slug = req.query['...slug'] ?? req.query.slug;
  if (Array.isArray(slug)) return slug.filter(Boolean);
  if (typeof slug === 'string' && slug.trim()) {
    return slug
      .split('/')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function isProductWriteRoute(req: VercelRequest): boolean {
  const method = (req.method ?? 'GET').toUpperCase();
  const segments = getAdminSegments(req);
  if (method === 'POST' && segments.length === 1 && segments[0] === 'products') {
    return true;
  }
  if (method === 'PUT' && segments.length === 2 && segments[0] === 'products') {
    return true;
  }
  return false;
}

function getPeriodStart(period: string): Date | null {
  const now = new Date();
  switch (period) {
    case 'today': {
      // Start of current day in America/Sao_Paulo (UTC-3)
      const shifted = new Date(now.getTime() - 3 * 60 * 60 * 1000);
      shifted.setUTCHours(0, 0, 0, 0);
      return new Date(shifted.getTime() + 3 * 60 * 60 * 1000);
    }
    case '24h':
      return new Date(now.getTime() - 24 * 60 * 60 * 1000);
    case '7d':
      return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    case '30d':
      return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    case 'all':
    default:
      return null;
  }
}

function buildProductFields(parsed: ProductInput) {
  const isOffer = parsed.categoryType === 'offer' || parsed.categoryType === 'combo_offer';
  const isCombo = parsed.categoryType === 'combo' || parsed.categoryType === 'combo_offer';
  const customCategoryName =
    parsed.categoryType === 'custom'
      ? normalizeCustomCategoryName(parsed.customCategoryName ?? '')
      : null;

  const originalPrice =
    isOffer && parsed.originalPrice && parsed.originalPrice > parsed.price
      ? Math.round(parsed.originalPrice * 100) / 100
      : null;

  const price = Math.round(parsed.price * 100) / 100;
  const discountPercent =
    originalPrice && originalPrice > price
      ? Math.round(((originalPrice - price) / originalPrice) * 100)
      : null;

  const offerExpiresAt =
    isOffer && parsed.offerExpiresAt ? new Date(parsed.offerExpiresAt) : null;

  return {
    title: parsed.title,
    description: parsed.description,
    price,
    originalPrice,
    discountPercent,
    categoryType: parsed.categoryType,
    customCategoryName,
    isOffer,
    isCombo,
    offerExpiresAt,
    status: parsed.status,
    images: parsed.images,
  };
}

function serializeAdminProduct(doc: ProductDocument, whatsappClicksCount: number, now: Date) {
  return {
    _id: doc._id.toHexString(),
    title: doc.title,
    description: doc.description,
    price: doc.price,
    originalPrice: doc.originalPrice,
    discountPercent: doc.discountPercent,
    categoryType: doc.categoryType,
    customCategoryName: doc.customCategoryName,
    isOffer: doc.isOffer,
    isCombo: doc.isCombo,
    offerExpiresAt: doc.offerExpiresAt ? doc.offerExpiresAt.toISOString() : null,
    isOfferExpired: isProductOfferExpired(doc, now),
    status: doc.status,
    images: doc.images,
    isFeatured: doc.isFeatured,
    featuredOrder: doc.featuredOrder,
    whatsappClicks: whatsappClicksCount,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

async function handleAdminRequest(req: VercelRequest, res: VercelResponse): Promise<void> {
  // Always enforce strict private no-store cache headers on /api/admin/*
  res.setHeader('Cache-Control', 'no-store, private');

  const adminUser = await requireAdmin(req, res);
  const method = (req.method ?? 'GET').toUpperCase();
  const segments = getAdminSegments(req);

  const [resource, second, third] = segments;

  // ---------------------------------------------------------------------------
  // GET /api/admin/overview (legacy compatibility)
  // ---------------------------------------------------------------------------
  if (resource === 'overview' && method === 'GET' && segments.length === 1) {
    const { users, refreshTokens, securityLogs } = await getCollections();
    const now = new Date();
    const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const [totalUsers, activeAdmins, activeSessions, securityEvents24h, recentEvents] =
      await Promise.all([
        users.countDocuments({}),
        users.countDocuments({ role: 'admin', isActive: true, isBlocked: { $ne: true } }),
        refreshTokens.countDocuments({ revokedAt: null, expiresAt: { $gt: now } }),
        securityLogs.countDocuments({ createdAt: { $gte: last24h } }),
        securityLogs
          .find(
            {},
            {
              projection: { _id: 1, event: 1, email: 1, ip: 1, path: 1, createdAt: 1 },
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
      metrics: { totalUsers, activeAdmins, activeSessions, securityEvents24h },
      recentSecurityEvents: recentEvents.map((entry) => ({
        id: entry._id?.toHexString() ?? '',
        event: entry.event,
        email: entry.email,
        ip: entry.ip,
        path: entry.path,
        createdAt: entry.createdAt.toISOString(),
      })),
    });
    return;
  }

  // ---------------------------------------------------------------------------
  // GET /api/admin/dashboard?period=today|7d|30d|all
  // ---------------------------------------------------------------------------
  if (resource === 'dashboard' && method === 'GET' && segments.length === 1) {
    const periodParam = typeof req.query.period === 'string' ? req.query.period : '7d';
    const period = ['today', '7d', '30d', 'all'].includes(periodParam) ? periodParam : '7d';
    const since = getPeriodStart(period);
    const dateFilter = since ? { createdAt: { $gte: since } } : {};

    const { siteVisits, authEvents, whatsappClicks, products, users } = await getCollections();

    const [
      totalVisits,
      uniqueVisitorGroups,
      newRegistrations,
      totalLogins,
      newUserLogins,
      totalWhatsappClicks,
      topClickedAgg,
      totalProducts,
      activeProducts,
      pausedProducts,
      soldOutProducts,
      totalUsers,
    ] = await Promise.all([
      siteVisits.countDocuments(dateFilter),
      siteVisits
        .aggregate<{ count: number }>([
          { $match: dateFilter },
          { $group: { _id: { dayKey: '$dayKey', visitorHash: '$visitorHash' } } },
          { $count: 'count' },
        ])
        .toArray(),
      authEvents.countDocuments({ ...dateFilter, type: 'register' }),
      authEvents.countDocuments({ ...dateFilter, type: 'login' }),
      authEvents.countDocuments({ ...dateFilter, type: 'login', isNewUserLogin: true }),
      whatsappClicks.countDocuments(dateFilter),
      whatsappClicks
        .aggregate<{ _id: ObjectId; clicks: number; cartClicks: number; directClicks: number }>([
          { $match: dateFilter },
          {
            $group: {
              _id: '$productId',
              clicks: { $sum: 1 },
              cartClicks: { $sum: { $cond: [{ $eq: ['$source', 'cart'] }, 1, 0] } },
              directClicks: { $sum: { $cond: [{ $eq: ['$source', 'product'] }, 1, 0] } },
            },
          },
          { $sort: { clicks: -1 } },
          { $limit: 10 },
        ])
        .toArray(),
      products.countDocuments({}),
      products.countDocuments({ status: 'active' }),
      products.countDocuments({ status: 'paused' }),
      products.countDocuments({ status: 'sold_out' }),
      users.countDocuments({}),
    ]);

    const topIds = topClickedAgg.map((row) => row._id);
    const topProductsDocs =
      topIds.length > 0
        ? await products
            .find(
              { _id: { $in: topIds } },
              { projection: { _id: 1, title: 1, price: 1, status: 1, images: { $slice: 1 } } },
            )
            .toArray()
        : [];
    const productMap = new Map(topProductsDocs.map((p) => [p._id.toHexString(), p]));

    const topDesiredProducts = topClickedAgg.map((row) => {
      const id = row._id.toHexString();
      const prod = productMap.get(id);
      return {
        productId: id,
        title: prod?.title ?? 'Produto removido',
        price: prod?.price ?? 0,
        status: prod?.status ?? 'paused',
        thumbnail: prod?.images?.[0] ?? null,
        clicks: row.clicks,
        directClicks: row.directClicks,
        cartClicks: row.cartClicks,
      };
    });

    res.status(200).json({
      period,
      metrics: {
        totalVisits,
        uniqueDailyVisitors: uniqueVisitorGroups[0]?.count ?? 0,
        newRegistrations,
        totalLogins,
        newUserLogins,
        totalWhatsappClicks,
        totalProducts,
        activeProducts,
        pausedProducts,
        soldOutProducts,
        totalUsers,
      },
      topDesiredProducts,
    });
    return;
  }

  // ---------------------------------------------------------------------------
  // PRODUCTS: /api/admin/products...
  // ---------------------------------------------------------------------------
  if (resource === 'products') {
    const { products, whatsappClicks } = await getCollections();

    // GET /api/admin/products
    if (method === 'GET' && segments.length === 1) {
      const now = new Date();
      const [docs, clickCountsAgg] = await Promise.all([
        products.find({}).sort({ createdAt: -1 }).toArray(),
        whatsappClicks
          .aggregate<{ _id: ObjectId; count: number }>([
            { $group: { _id: '$productId', count: { $sum: 1 } } },
          ])
          .toArray(),
      ]);

      const clickMap = new Map(clickCountsAgg.map((row) => [row._id.toHexString(), row.count]));
      const customCategorySet = new Set<string>();
      for (const doc of docs) {
        if (doc.categoryType === 'custom' && doc.customCategoryName) {
          customCategorySet.add(doc.customCategoryName);
        }
      }

      res.status(200).json({
        products: docs.map((doc) =>
          serializeAdminProduct(doc, clickMap.get(doc._id.toHexString()) ?? 0, now),
        ),
        customCategories: Array.from(customCategorySet).sort((a, b) =>
          a.localeCompare(b, 'pt-BR'),
        ),
      });
      return;
    }

    // POST /api/admin/products
    if (method === 'POST' && segments.length === 1) {
      const sanitizedBody = stripUnsafeMongoKeys(req.body);
      // Explicit binary check log on suspicious image uploads
      if (
        sanitizedBody &&
        typeof sanitizedBody === 'object' &&
        Array.isArray((sanitizedBody as { images?: unknown }).images)
      ) {
        for (const img of (sanitizedBody as { images: unknown[] }).images) {
          if (typeof img === 'string' && !validateWebpDataUrl(img).valid) {
            await recordSecurityLog({
              req,
              event: 'INVALID_IMAGE_UPLOAD',
              userId: adminUser._id,
              email: adminUser.email,
              metadata: { reason: validateWebpDataUrl(img).reason ?? 'invalid_webp' },
            });
            break;
          }
        }
      }

      const parsed = productInputSchema.parse(sanitizedBody);
      const fields = buildProductFields(parsed);
      const now = new Date();

      const newProduct: ProductDocument = {
        _id: new ObjectId(),
        ...fields,
        isFeatured: false,
        featuredOrder: null,
        createdBy: adminUser._id,
        createdAt: now,
        updatedAt: now,
      };

      await products.insertOne(newProduct);

      res.status(201).json({
        product: serializeAdminProduct(newProduct, 0, now),
      });
      return;
    }

    // Routes requiring :id
    const productId = second ?? '';
    if (!ObjectId.isValid(productId)) {
      throw new AppError(400, 'ID de produto inválido.', 'INVALID_PRODUCT_ID');
    }
    const objectId = new ObjectId(productId);

    // PUT /api/admin/products/:id
    if (method === 'PUT' && segments.length === 2) {
      const sanitizedBody = stripUnsafeMongoKeys(req.body);
      const parsed = productInputSchema.parse(sanitizedBody);
      const fields = buildProductFields(parsed);
      const now = new Date();

      const updated = await products.findOneAndUpdate(
        { _id: objectId },
        {
          $set: {
            ...fields,
            updatedAt: now,
          },
        },
        { returnDocument: 'after' },
      );

      if (!updated) {
        throw new AppError(404, 'Produto não encontrado.', 'PRODUCT_NOT_FOUND');
      }

      const clicks = await whatsappClicks.countDocuments({ productId: objectId });
      res.status(200).json({
        product: serializeAdminProduct(updated, clicks, now),
      });
      return;
    }

    // DELETE /api/admin/products/:id
    if (method === 'DELETE' && segments.length === 2) {
      const deleted = await products.findOneAndDelete({ _id: objectId });
      if (!deleted) {
        throw new AppError(404, 'Produto não encontrado.', 'PRODUCT_NOT_FOUND');
      }

      // If it was in Featured Products, re-index remaining featured items cleanly
      if (deleted.isFeatured) {
        const remainingFeatured = await products
          .find({ isFeatured: true }, { projection: { _id: 1 } })
          .sort({ featuredOrder: 1 })
          .toArray();
        if (remainingFeatured.length > 0) {
          await products.bulkWrite(
            remainingFeatured.map((doc, idx) => ({
              updateOne: {
                filter: { _id: doc._id },
                update: { $set: { featuredOrder: idx } },
              },
            })),
          );
        }
      }

      res.status(200).json({ ok: true, deletedId: productId });
      return;
    }

    // PATCH /api/admin/products/:id/status
    if (method === 'PATCH' && segments.length === 3 && third === 'status') {
      const sanitizedBody = stripUnsafeMongoKeys(req.body);
      const { status } = updateProductStatusSchema.parse(sanitizedBody);
      const now = new Date();

      const updated = await products.findOneAndUpdate(
        { _id: objectId },
        { $set: { status, updatedAt: now } },
        { returnDocument: 'after' },
      );

      if (!updated) {
        throw new AppError(404, 'Produto não encontrado.', 'PRODUCT_NOT_FOUND');
      }

      const clicks = await whatsappClicks.countDocuments({ productId: objectId });
      res.status(200).json({
        product: serializeAdminProduct(updated, clicks, now),
      });
      return;
    }

    // POST /api/admin/products/:id/duplicate
    if (method === 'POST' && segments.length === 3 && third === 'duplicate') {
      const source = await products.findOne({ _id: objectId });
      if (!source) {
        throw new AppError(404, 'Produto não encontrado.', 'PRODUCT_NOT_FOUND');
      }

      const now = new Date();
      const copyTitle = `Cópia de ${source.title}`.slice(0, 140);
      const duplicated: ProductDocument = {
        _id: new ObjectId(),
        title: copyTitle,
        description: source.description,
        price: source.price,
        originalPrice: source.originalPrice,
        discountPercent: source.discountPercent,
        categoryType: source.categoryType,
        customCategoryName: source.customCategoryName,
        isOffer: source.isOffer,
        isCombo: source.isCombo,
        offerExpiresAt: source.offerExpiresAt,
        status: 'paused',
        images: [...source.images],
        isFeatured: false,
        featuredOrder: null,
        createdBy: adminUser._id,
        createdAt: now,
        updatedAt: now,
      };

      await products.insertOne(duplicated);

      res.status(201).json({
        product: serializeAdminProduct(duplicated, 0, now),
      });
      return;
    }
  }

  // ---------------------------------------------------------------------------
  // PUT /api/admin/featured-products
  // ---------------------------------------------------------------------------
  if (resource === 'featured-products' && method === 'PUT' && segments.length === 1) {
    const sanitizedBody = stripUnsafeMongoKeys(req.body);
    const { productIds } = featuredProductsSchema.parse(sanitizedBody);

    const uniqueIds = Array.from(new Set(productIds));
    for (const id of uniqueIds) {
      if (!ObjectId.isValid(id)) {
        throw new AppError(400, `ID de produto inválido: ${id}`, 'INVALID_PRODUCT_ID');
      }
    }

    const objectIds = uniqueIds.map((id) => new ObjectId(id));
    const { products } = await getCollections();

    if (objectIds.length > 0) {
      const existingCount = await products.countDocuments({ _id: { $in: objectIds } });
      if (existingCount !== objectIds.length) {
        throw new AppError(
          400,
          'Um ou mais produtos selecionados não foram encontrados no banco.',
          'PRODUCT_NOT_FOUND',
        );
      }
    }

    const now = new Date();
    // Atomic bulk reset + ordered assignment
    await products.updateMany(
      { _id: { $nin: objectIds }, isFeatured: true },
      { $set: { isFeatured: false, featuredOrder: null, updatedAt: now } },
    );

    if (objectIds.length > 0) {
      await products.bulkWrite(
        objectIds.map((id, index) => ({
          updateOne: {
            filter: { _id: id },
            update: {
              $set: {
                isFeatured: true,
                featuredOrder: index,
                updatedAt: now,
              },
            },
          },
        })),
      );
    }

    res.status(200).json({
      ok: true,
      featuredIds: uniqueIds,
    });
    return;
  }

  // ---------------------------------------------------------------------------
  // USERS: GET /api/admin/users & PATCH /api/admin/users/:id/block
  // ---------------------------------------------------------------------------
  if (resource === 'users') {
    const { users, refreshTokens } = await getCollections();

    // GET /api/admin/users
    if (method === 'GET' && segments.length === 1) {
      const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1);
      const limit = Math.min(50, Math.max(5, Number.parseInt(String(req.query.limit ?? '20'), 10) || 20));
      const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
      const statusFilter = typeof req.query.status === 'string' ? req.query.status : 'all';

      const filter: Record<string, unknown> = {};
      if (statusFilter === 'blocked') {
        filter.isBlocked = true;
      } else if (statusFilter === 'active') {
        filter.isBlocked = { $ne: true };
      }

      if (search) {
        const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        filter.$or = [
          { username: { $regex: escaped, $options: 'i' } },
          { email: { $regex: escaped, $options: 'i' } },
        ];
      }

      const [docs, total] = await Promise.all([
        users
          .find(filter, {
            projection: {
              _id: 1,
              username: 1,
              email: 1,
              role: 1,
              isActive: 1,
              isBlocked: 1,
              blockedAt: 1,
              termsAccepted: 1,
              termsVersion: 1,
              termsAcceptedAt: 1,
              lastTermsAcceptedAt: 1,
              createdAt: 1,
              lastLoginAt: 1,
            },
          })
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .toArray(),
        users.countDocuments(filter),
      ]);

      res.status(200).json({
        users: docs.map((u) => ({
          id: u._id.toHexString(),
          username: u.username,
          email: u.email,
          role: u.role,
          isBlocked: u.isBlocked === true,
          blockedAt: u.blockedAt ? u.blockedAt.toISOString() : null,
          termsVersion: u.termsVersion ?? null,
          termsAcceptedAt: u.termsAcceptedAt ? u.termsAcceptedAt.toISOString() : null,
          createdAt: u.createdAt.toISOString(),
          lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
        })),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      });
      return;
    }

    // PATCH /api/admin/users/:id/block
    if (method === 'PATCH' && segments.length === 3 && third === 'block') {
      const targetId = second ?? '';
      if (!ObjectId.isValid(targetId)) {
        throw new AppError(400, 'ID de usuário inválido.', 'INVALID_USER_ID');
      }

      const targetObjectId = new ObjectId(targetId);
      if (targetObjectId.equals(adminUser._id)) {
        throw new AppError(400, 'Você não pode bloquear sua própria conta.', 'CANNOT_BLOCK_SELF');
      }

      const sanitizedBody = stripUnsafeMongoKeys(req.body);
      const { isBlocked } = blockUserSchema.parse(sanitizedBody);

      const targetUser = await users.findOne({ _id: targetObjectId });
      if (!targetUser) {
        throw new AppError(404, 'Usuário não encontrado.', 'USER_NOT_FOUND');
      }

      if (targetUser.role === 'admin') {
        throw new AppError(
          403,
          'Não é permitido bloquear outra conta com permissão de administrador.',
          'CANNOT_BLOCK_ADMIN',
        );
      }

      const now = new Date();
      await users.updateOne(
        { _id: targetObjectId },
        {
          $set: {
            isBlocked,
            blockedAt: isBlocked ? now : null,
            updatedAt: now,
          },
        },
      );

      if (isBlocked) {
        await refreshTokens.updateMany(
          { userId: targetObjectId, revokedAt: null },
          { $set: { revokedAt: now } },
        );
      }

      await recordSecurityLog({
        req,
        event: isBlocked ? 'USER_BLOCKED' : 'USER_UNBLOCKED',
        userId: targetObjectId,
        email: targetUser.email,
        metadata: {
          actedByAdminId: adminUser._id.toHexString(),
          actedByAdminEmail: adminUser.email,
        },
      });

      res.status(200).json({
        ok: true,
        userId: targetId,
        isBlocked,
      });
      return;
    }
  }

  // ---------------------------------------------------------------------------
  // GET /api/admin/security-alerts?type=all|...&period=24h|7d
  // ---------------------------------------------------------------------------
  if (resource === 'security-alerts' && method === 'GET' && segments.length === 1) {
    const { securityLogs } = await getCollections();
    const typeFilter = typeof req.query.type === 'string' ? req.query.type : 'all';
    const periodParam = typeof req.query.period === 'string' ? req.query.period : '7d';
    const since = getPeriodStart(periodParam === '24h' ? '24h' : '7d');

    const now = new Date();
    const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const last7d = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const ALERT_EVENTS: SecurityEventType[] = [
      'RATE_LIMIT_EXCEEDED',
      'LOGIN_LOCKED',
      'LOGIN_FAILED',
      'RECAPTCHA_FAILED',
      'REFRESH_TOKEN_REUSE',
      'ADMIN_ACCESS_DENIED',
      'CSRF_REJECTED',
      'NOSQL_INJECTION_BLOCKED',
      'USER_BLOCKED',
      'USER_UNBLOCKED',
      'BLOCKED_ACCOUNT_LOGIN',
      'INVALID_IMAGE_UPLOAD',
    ];

    const listFilter: Record<string, unknown> = {
      event: typeFilter !== 'all' ? typeFilter : { $in: ALERT_EVENTS },
    };
    if (since) {
      listFilter.createdAt = { $gte: since };
    }

    const [
      events,
      bruteForce24h,
      bruteForce7d,
      recaptcha24h,
      recaptcha7d,
      tokenReuse24h,
      tokenReuse7d,
      adminDenied24h,
      adminDenied7d,
    ] = await Promise.all([
      securityLogs
        .find(listFilter, {
          projection: {
            _id: 1,
            event: 1,
            email: 1,
            ip: 1,
            path: 1,
            metadata: 1,
            createdAt: 1,
          },
        })
        .sort({ createdAt: -1 })
        .limit(60)
        .toArray(),
      securityLogs.countDocuments({
        event: { $in: ['RATE_LIMIT_EXCEEDED', 'LOGIN_LOCKED'] },
        createdAt: { $gte: last24h },
      }),
      securityLogs.countDocuments({
        event: { $in: ['RATE_LIMIT_EXCEEDED', 'LOGIN_LOCKED'] },
        createdAt: { $gte: last7d },
      }),
      securityLogs.countDocuments({ event: 'RECAPTCHA_FAILED', createdAt: { $gte: last24h } }),
      securityLogs.countDocuments({ event: 'RECAPTCHA_FAILED', createdAt: { $gte: last7d } }),
      securityLogs.countDocuments({ event: 'REFRESH_TOKEN_REUSE', createdAt: { $gte: last24h } }),
      securityLogs.countDocuments({ event: 'REFRESH_TOKEN_REUSE', createdAt: { $gte: last7d } }),
      securityLogs.countDocuments({ event: 'ADMIN_ACCESS_DENIED', createdAt: { $gte: last24h } }),
      securityLogs.countDocuments({ event: 'ADMIN_ACCESS_DENIED', createdAt: { $gte: last7d } }),
    ]);

    res.status(200).json({
      summary: {
        bruteForce: { last24h: bruteForce24h, last7d: bruteForce7d },
        recaptchaFailed: { last24h: recaptcha24h, last7d: recaptcha7d },
        refreshTokenReuse: { last24h: tokenReuse24h, last7d: tokenReuse7d },
        adminAccessDenied: { last24h: adminDenied24h, last7d: adminDenied7d },
      },
      events: events.map((entry) => ({
        id: entry._id?.toHexString() ?? '',
        event: entry.event,
        email: entry.email,
        ip: entry.ip,
        path: entry.path,
        metadata: entry.metadata ?? {},
        createdAt: entry.createdAt.toISOString(),
      })),
    });
    return;
  }

  throw new AppError(404, 'Rota administrativa não encontrada.', 'NOT_FOUND');
}

const productWriteHandler = withApiHandler(
  {
    methods: ['POST', 'PUT'],
    requireJsonBody: true,
    maxBodyBytes: FOUR_MB,
  },
  handleAdminRequest,
);

const standardAdminHandler = withApiHandler(
  {
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    requireJsonBody: false,
    maxBodyBytes: TEN_KB,
  },
  handleAdminRequest,
);

export default async function adminRouter(
  req: VercelRequest,
  res: VercelResponse,
): Promise<void> {
  if (isProductWriteRoute(req)) {
    await productWriteHandler(req, res);
    return;
  }
  await standardAdminHandler(req, res);
}
