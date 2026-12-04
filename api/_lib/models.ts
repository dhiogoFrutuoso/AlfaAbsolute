import type { ObjectId } from 'mongodb';

export type UserRole = 'user' | 'admin';

export interface UserDocument {
  _id: ObjectId;
  username: string;
  usernameLower: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  lastLoginAt: Date | null;
}

export interface PublicUser {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface RefreshTokenDocument {
  _id: ObjectId;
  userId: ObjectId;
  familyId: string;
  tokenHash: string;
  createdAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
  replacedByHash: string | null;
  ip: string;
  userAgent: string;
}

export interface RateLimitDocument {
  _id: string;
  count: number;
  expiresAt: Date;
}

export interface LoginLockoutDocument {
  _id: string; // normalized email
  failedAttempts: number;
  lockedUntil: Date | null;
  updatedAt: Date;
  expiresAt: Date;
}

export type SecurityEventType =
  | 'REGISTER_SUCCESS'
  | 'LOGIN_SUCCESS'
  | 'LOGIN_FAILED'
  | 'LOGIN_LOCKED'
  | 'LOGOUT'
  | 'RECAPTCHA_FAILED'
  | 'REFRESH_TOKEN_REUSE'
  | 'RATE_LIMIT_EXCEEDED'
  | 'ADMIN_ACCESS'
  | 'ADMIN_ACCESS_DENIED'
  | 'CSRF_REJECTED'
  | 'NOSQL_INJECTION_BLOCKED';

export interface SecurityLogDocument {
  _id?: ObjectId;
  event: SecurityEventType;
  userId: ObjectId | null;
  email: string | null;
  ip: string;
  userAgent: string;
  path: string;
  metadata: Record<string, unknown>;
  createdAt: Date;
  expiresAt: Date;
}

export function toPublicUser(user: UserDocument): PublicUser {
  return {
    id: user._id.toHexString(),
    username: user.username,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt.toISOString(),
  };
}
