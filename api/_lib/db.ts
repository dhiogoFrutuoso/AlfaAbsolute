import { MongoClient, type Collection, type Db } from 'mongodb';
import { getMongoDbName, getRequiredEnv } from './env.js';
import type {
  LoginLockoutDocument,
  RateLimitDocument,
  RefreshTokenDocument,
  SecurityLogDocument,
  UserDocument,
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
  refreshTokens: Collection<RefreshTokenDocument>;
  rateLimits: Collection<RateLimitDocument>;
  loginLockouts: Collection<LoginLockoutDocument>;
  securityLogs: Collection<SecurityLogDocument>;
}> {
  const db = await getDb();
  return {
    users: db.collection<UserDocument>('users'),
    refreshTokens: db.collection<RefreshTokenDocument>('refresh_tokens'),
    rateLimits: db.collection<RateLimitDocument>('rate_limits'),
    loginLockouts: db.collection<LoginLockoutDocument>('login_lockouts'),
    securityLogs: db.collection<SecurityLogDocument>('security_logs'),
  };
}
