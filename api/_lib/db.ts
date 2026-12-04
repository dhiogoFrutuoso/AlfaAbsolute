import { MongoClient, type Collection, type Db } from 'mongodb';
import { getMongoDbName, getRequiredEnv } from './env.js';
import type {
  AuthEventDocument,
  LoginLockoutDocument,
  ProductDocument,
  RateLimitDocument,
  RefreshTokenDocument,
  SecurityLogDocument,
  SiteVisitDocument,
  UserDocument,
  WhatsAppClickDocument,
} from './models.js';

declare global {
  var __alfaMongoClientPromise: Promise<MongoClient> | undefined;
  var __alfaIndexesReadyPromise: Promise<void> | undefined;
}

function getClientPromise(): Promise<MongoClient> {
  if (!globalThis.__alfaMongoClientPromise) {
    const uri = getRequiredEnv('MONGODB_URI');
    const client = new MongoClient(uri, {
      maxPoolSize: 10,
      minPoolSize: 0,
      maxIdleTimeMS: 30_000,
      serverSelectionTimeoutMS: 5_000,
      connectTimeoutMS: 10_000,
    });
    globalThis.__alfaMongoClientPromise = client.connect().catch((err: unknown) => {
      globalThis.__alfaMongoClientPromise = undefined;
      throw err;
    });
  }
  return globalThis.__alfaMongoClientPromise;
}

export async function getDb(): Promise<Db> {
  const client = await getClientPromise();
  const db = client.db(getMongoDbName());
  await ensureIndexes(db);
  return db;
}

async function ensureIndexes(db: Db): Promise<void> {
  if (!globalThis.__alfaIndexesReadyPromise) {
    globalThis.__alfaIndexesReadyPromise = (async () => {
      await Promise.all([
        db.collection('users').createIndex({ email: 1 }, { unique: true, name: 'uniq_users_email' }),
        db
          .collection('users')
          .createIndex({ usernameLower: 1 }, { unique: true, name: 'uniq_users_username_lower' }),
        db
          .collection('users')
          .createIndex({ createdAt: -1 }, { name: 'idx_users_created' }),
        db
          .collection('refresh_tokens')
          .createIndex({ tokenHash: 1 }, { unique: true, name: 'uniq_refresh_token_hash' }),
        db
          .collection('refresh_tokens')
          .createIndex({ familyId: 1 }, { name: 'idx_refresh_family' }),
        db
          .collection('refresh_tokens')
          .createIndex({ userId: 1 }, { name: 'idx_refresh_user' }),
        db
          .collection('refresh_tokens')
          .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0, name: 'ttl_refresh_expires' }),
        db
          .collection('rate_limits')
          .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0, name: 'ttl_rate_limits' }),
        db
          .collection('login_lockouts')
          .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0, name: 'ttl_login_lockouts' }),
        db
          .collection('security_logs')
          .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0, name: 'ttl_security_logs' }),
        db
          .collection('security_logs')
          .createIndex({ createdAt: -1 }, { name: 'idx_security_logs_created' }),
        db
          .collection('security_logs')
          .createIndex({ event: 1, createdAt: -1 }, { name: 'idx_security_logs_event_created' }),
        db
          .collection('products')
          .createIndex({ status: 1, createdAt: -1 }, { name: 'idx_products_status_created' }),
        db
          .collection('products')
          .createIndex({ isFeatured: 1, featuredOrder: 1 }, { name: 'idx_products_featured' }),
        db
          .collection('products')
          .createIndex({ categoryType: 1, customCategoryName: 1 }, { name: 'idx_products_category' }),
        db
          .collection('site_visits')
          .createIndex({ createdAt: -1 }, { name: 'idx_site_visits_created' }),
        db
          .collection('site_visits')
          .createIndex({ dayKey: 1, visitorHash: 1 }, { name: 'idx_site_visits_day_visitor' }),
        db
          .collection('auth_events')
          .createIndex({ createdAt: -1, type: 1 }, { name: 'idx_auth_events_created_type' }),
        db
          .collection('whatsapp_clicks')
          .createIndex({ createdAt: -1 }, { name: 'idx_wa_clicks_created' }),
        db
          .collection('whatsapp_clicks')
          .createIndex({ productId: 1, createdAt: -1 }, { name: 'idx_wa_clicks_product_created' }),
      ]);
    })().catch((err: unknown) => {
      globalThis.__alfaIndexesReadyPromise = undefined;
      throw err;
    });
  }
  await globalThis.__alfaIndexesReadyPromise;
}

export async function getCollections(): Promise<{
  users: Collection<UserDocument>;
  products: Collection<ProductDocument>;
  siteVisits: Collection<SiteVisitDocument>;
  authEvents: Collection<AuthEventDocument>;
  whatsappClicks: Collection<WhatsAppClickDocument>;
  refreshTokens: Collection<RefreshTokenDocument>;
  rateLimits: Collection<RateLimitDocument>;
  loginLockouts: Collection<LoginLockoutDocument>;
  securityLogs: Collection<SecurityLogDocument>;
}> {
  const db = await getDb();
  return {
    users: db.collection<UserDocument>('users'),
    products: db.collection<ProductDocument>('products'),
    siteVisits: db.collection<SiteVisitDocument>('site_visits'),
    authEvents: db.collection<AuthEventDocument>('auth_events'),
    whatsappClicks: db.collection<WhatsAppClickDocument>('whatsapp_clicks'),
    refreshTokens: db.collection<RefreshTokenDocument>('refresh_tokens'),
    rateLimits: db.collection<RateLimitDocument>('rate_limits'),
    loginLockouts: db.collection<LoginLockoutDocument>('login_lockouts'),
    securityLogs: db.collection<SecurityLogDocument>('security_logs'),
  };
}
