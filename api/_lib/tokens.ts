import { createHash, randomBytes } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { SignJWT, jwtVerify } from 'jose';
import { getRequiredEnv, isProduction } from './env.js';
import type { UserRole } from './models.js';

export const ACCESS_TOKEN_COOKIE = 'alfa_access_token';
export const REFRESH_TOKEN_COOKIE = 'alfa_refresh_token';

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60; // 15 minutes
export const REFRESH_TOKEN_TTL_SECONDS = 90 * 24 * 60 * 60; // 90 days (sliding)

export interface AccessTokenPayload {
  sub: string;
  role: UserRole;
  username: string;
  email: string;
}

function getAccessSecret(): Uint8Array {
  const secret = getRequiredEnv('JWT_ACCESS_SECRET');
  if (secret.length < 32) {
    throw new Error('JWT_ACCESS_SECRET must be at least 32 characters long');
  }
  return new TextEncoder().encode(secret);
}

export async function signAccessToken(payload: AccessTokenPayload): Promise<string> {
  return new SignJWT({
    role: payload.role,
    username: payload.username,
    email: payload.email,
  })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(payload.sub)
    .setIssuer('alfa-absolute')
    .setAudience('alfa-absolute-web')
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TOKEN_TTL_SECONDS}s`)
    .sign(getAccessSecret());
}

export async function verifyAccessToken(token: string): Promise<AccessTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getAccessSecret(), {
      issuer: 'alfa-absolute',
      audience: 'alfa-absolute-web',
      algorithms: ['HS256'],
    });

    if (
      typeof payload.sub !== 'string' ||
      typeof payload.username !== 'string' ||
      typeof payload.email !== 'string' ||
      (payload.role !== 'user' && payload.role !== 'admin')
    ) {
      return null;
    }

    return {
      sub: payload.sub,
      role: payload.role,
      username: payload.username,
      email: payload.email,
    };
  } catch {
    return null;
  }
}

export function generateOpaqueToken(): string {
  return randomBytes(32).toString('base64url');
}

export function generateTokenFamilyId(): string {
  return randomBytes(16).toString('hex');
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function parseCookies(req: VercelRequest): Record<string, string> {
  const header = req.headers.cookie;
  if (!header) return {};

  const cookies: Record<string, string> = {};
  for (const part of header.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex === -1) continue;
    const key = part.slice(0, eqIndex).trim();
    const val = part.slice(eqIndex + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(val);
      } catch {
        cookies[key] = val;
      }
    }
  }
  return cookies;
}

function serializeCookie(
  name: string,
  value: string,
  options: {
    maxAge: number;
    path: string;
    httpOnly?: boolean;
    secure?: boolean;
    sameSite?: 'Lax' | 'Strict' | 'None';
  },
): string {
  const parts = [`${name}=${encodeURIComponent(value)}`];
  parts.push(`Path=${options.path}`);
  parts.push(`Max-Age=${options.maxAge}`);
  if (options.httpOnly !== false) {
    parts.push('HttpOnly');
  }
  if (options.secure ?? isProduction()) {
    parts.push('Secure');
  }
  parts.push(`SameSite=${options.sameSite ?? 'Lax'}`);
  return parts.join('; ');
}

export function setAuthCookies(
  res: VercelResponse,
  accessToken: string,
  refreshToken: string,
): void {
  const secure = isProduction();
  const cookies = [
    serializeCookie(ACCESS_TOKEN_COOKIE, accessToken, {
      maxAge: ACCESS_TOKEN_TTL_SECONDS,
      path: '/',
      httpOnly: true,
      secure,
      sameSite: 'Lax',
    }),
    serializeCookie(REFRESH_TOKEN_COOKIE, refreshToken, {
      maxAge: REFRESH_TOKEN_TTL_SECONDS,
      path: '/api/auth',
      httpOnly: true,
      secure,
      sameSite: 'Lax',
    }),
  ];
  res.setHeader('Set-Cookie', cookies);
}

export function clearAuthCookies(res: VercelResponse): void {
  const secure = isProduction();
  const cookies = [
    serializeCookie(ACCESS_TOKEN_COOKIE, '', {
      maxAge: 0,
      path: '/',
      httpOnly: true,
      secure,
      sameSite: 'Lax',
    }),
    serializeCookie(REFRESH_TOKEN_COOKIE, '', {
      maxAge: 0,
      path: '/api/auth',
      httpOnly: true,
      secure,
      sameSite: 'Lax',
    }),
  ];
  res.setHeader('Set-Cookie', cookies);
}
