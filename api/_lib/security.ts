import type { VercelRequest, VercelResponse } from '@vercel/node';
import { ZodError } from 'zod';
import { recordSecurityLog } from './audit.js';
import { getAllowedOrigins, isProduction } from './env.js';
import { checkRateLimit } from './rateLimit.js';
import { getClientIp, hasDuplicateQueryParams, hasUnsafeMongoKeys } from './sanitize.js';

export class AppError extends Error {
  statusCode: number;
  code: string;
  expose: boolean;

  constructor(statusCode: number, message: string, code = 'APP_ERROR', expose = true) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.expose = expose;
  }
}

export const API_CSP_HEADER = [
  "default-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function applySecurityHeaders(res: VercelResponse): void {
  res.setHeader('Content-Security-Policy', API_CSP_HEADER);
  res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), interest-cohort=()',
  );
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
}

function normalizeOrigin(raw: string): string | null {
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

function handleCors(req: VercelRequest, res: VercelResponse): boolean {
  const originHeader = req.headers.origin;
  const allowedOrigins = getAllowedOrigins();

  res.setHeader('Vary', 'Origin');

  if (typeof originHeader === 'string' && originHeader.trim()) {
    const normalized = normalizeOrigin(originHeader);
    if (!normalized || !allowedOrigins.includes(normalized)) {
      res.status(403).json({
        error: 'Origem não autorizada.',
        code: 'CORS_FORBIDDEN',
      });
      return false;
    }

    res.setHeader('Access-Control-Allow-Origin', normalized);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept');
    res.setHeader('Access-Control-Max-Age', '600');
  }

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return false;
  }

  return true;
}

async function validateCsrfOrigin(req: VercelRequest): Promise<void> {
  if (!req.method || !MUTATING_METHODS.has(req.method.toUpperCase())) {
    return;
  }

  const allowedOrigins = getAllowedOrigins();
  const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin : null;
  const refererHeader = typeof req.headers.referer === 'string' ? req.headers.referer : null;

  const candidate = originHeader
    ? normalizeOrigin(originHeader)
    : refererHeader
      ? normalizeOrigin(refererHeader)
      : null;

  if (!candidate || !allowedOrigins.includes(candidate)) {
    await recordSecurityLog({
      req,
      event: 'CSRF_REJECTED',
      metadata: { origin: originHeader ?? 'missing', hasReferer: Boolean(refererHeader) },
    });
    throw new AppError(403, 'Requisição bloqueada pela proteção CSRF.', 'CSRF_FORBIDDEN');
  }
}

function validatePayloadAndContentType(
  req: VercelRequest,
  requireJsonBody: boolean,
  maxBodyBytes: number,
): void {
  const method = (req.method ?? 'GET').toUpperCase();
  if (!MUTATING_METHODS.has(method)) {
    return;
  }

  const contentLengthHeader = req.headers['content-length'];
  if (typeof contentLengthHeader === 'string') {
    const declaredSize = Number.parseInt(contentLengthHeader, 10);
    if (!Number.isNaN(declaredSize) && declaredSize > maxBodyBytes) {
      throw new AppError(413, 'Tamanho da requisição excede o limite permitido.', 'PAYLOAD_TOO_LARGE');
    }
  }

  if (requireJsonBody) {
    const contentType = req.headers['content-type'] ?? '';
    if (!contentType.toLowerCase().includes('application/json')) {
      throw new AppError(
        415,
        'Content-Type inválido. Utilize application/json.',
        'UNSUPPORTED_MEDIA_TYPE',
      );
    }
  }

  if (req.body !== undefined && req.body !== null) {
    const serializedSize = Buffer.byteLength(
      typeof req.body === 'string' ? req.body : JSON.stringify(req.body),
      'utf8',
    );
    if (serializedSize > maxBodyBytes) {
      throw new AppError(413, 'Tamanho da requisição excede o limite permitido.', 'PAYLOAD_TOO_LARGE');
    }
  }
}

export interface ApiHandlerOptions {
  methods: Array<'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'>;
  requireJsonBody?: boolean;
  maxBodyBytes?: number;
  skipGlobalRateLimit?: boolean;
}

export type SecureApiHandler = (
  req: VercelRequest,
  res: VercelResponse,
) => Promise<void> | void;

/**
 * Wraps every Vercel Serverless Function with all mandatory security layers:
 * security headers, strict CORS allowlist, HPP protection, CSRF Origin/Referer check,
 * payload size & Content-Type enforcement, NoSQL injection key inspection,
 * distributed global rate limiting, and safe global error handling.
 */
export function withApiHandler(
  options: ApiHandlerOptions,
  handler: SecureApiHandler,
): (req: VercelRequest, res: VercelResponse) => Promise<void> {
  const maxBodyBytes = options.maxBodyBytes ?? 10 * 1024; // 10kb default

  return async (req: VercelRequest, res: VercelResponse): Promise<void> => {
    applySecurityHeaders(res);

    if (!handleCors(req, res)) {
      return;
    }

    try {
      const method = (req.method ?? 'GET').toUpperCase();
      if (!options.methods.includes(method as ApiHandlerOptions['methods'][number])) {
        res.setHeader('Allow', options.methods.join(', '));
        throw new AppError(405, 'Método HTTP não permitido.', 'METHOD_NOT_ALLOWED');
      }

      if (hasDuplicateQueryParams(req)) {
        throw new AppError(400, 'Parâmetros de consulta inválidos.', 'HPP_DETECTED');
      }

      const sanitizedQueryForCheck =
        req.query && typeof req.query === 'object'
          ? Object.fromEntries(
              Object.entries(req.query).filter(([key]) => key !== '...slug'),
            )
          : req.query;

      if (hasUnsafeMongoKeys(sanitizedQueryForCheck)) {
        await recordSecurityLog({
          req,
          event: 'NOSQL_INJECTION_BLOCKED',
          metadata: { source: 'query' },
        });
        throw new AppError(400, 'Requisição inválida.', 'INVALID_PAYLOAD');
      }

      await validateCsrfOrigin(req);

      validatePayloadAndContentType(req, Boolean(options.requireJsonBody), maxBodyBytes);

      if (options.requireJsonBody && (typeof req.body !== 'object' || req.body === null || Array.isArray(req.body))) {
        throw new AppError(400, 'Corpo JSON inválido.', 'INVALID_JSON');
      }

      if (req.body && hasUnsafeMongoKeys(req.body)) {
        await recordSecurityLog({
          req,
          event: 'NOSQL_INJECTION_BLOCKED',
          metadata: { source: 'body' },
        });
        throw new AppError(400, 'Requisição inválida.', 'INVALID_PAYLOAD');
      }

      if (!options.skipGlobalRateLimit) {
        const ip = getClientIp(req);
        const globalLimit = await checkRateLimit({
          key: `rl:global:${ip}`,
          limit: 120,
          windowSeconds: 15 * 60,
        });
        if (!globalLimit.allowed) {
          res.setHeader('Retry-After', String(globalLimit.retryAfterSeconds));
          await recordSecurityLog({
            req,
            event: 'RATE_LIMIT_EXCEEDED',
            metadata: { scope: 'global' },
          });
          throw new AppError(
            429,
            'Muitas requisições em sequência. Aguarde alguns instantes e tente novamente.',
            'RATE_LIMIT_EXCEEDED',
          );
        }
      }

      await handler(req, res);
    } catch (error: unknown) {
      handleApiError(error, res);
    }
  };
}

function handleApiError(error: unknown, res: VercelResponse): void {
  if (res.headersSent) {
    return;
  }

  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      error: error.expose ? error.message : 'Erro interno do servidor.',
      code: error.code,
    });
    return;
  }

  if (error instanceof ZodError) {
    const firstIssue = error.issues[0];
    res.status(400).json({
      error: firstIssue?.message ?? 'Dados informados são inválidos.',
      code: 'VALIDATION_ERROR',
      field: firstIssue?.path?.[0] ? String(firstIssue.path[0]) : undefined,
    });
    return;
  }

  // Never expose stack traces, collection names, or raw MongoDB errors to the client.
  // Log a redacted server-side diagnostic message for Vercel Runtime Logs.
  const safeMessage =
    error instanceof Error
      ? `${error.name}: ${error.message.replace(/mongodb(\+srv)?:\/\/[^@\s]+@/gi, 'mongodb$1://[REDACTED]@')}`
      : 'Unknown server error';
  console.error('[ALFA API Error]', safeMessage);
  if (!isProduction() && error instanceof Error && error.stack) {
    console.error(error.stack);
  }

  res.status(500).json({
    error: 'Não foi possível concluir sua solicitação no momento.',
    code: 'INTERNAL_SERVER_ERROR',
  });
}
