const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');

export class ApiError extends Error {
  status: number;
  code: string;
  field?: string;

  constructor(status: number, message: string, code = 'API_ERROR', field?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.field = field;
  }
}

let refreshInFlight: Promise<boolean> | null = null;
let onSessionExpired: (() => void) | null = null;

export function registerSessionExpiredHandler(handler: () => void): () => void {
  onSessionExpired = handler;
  return () => {
    if (onSessionExpired === handler) {
      onSessionExpired = null;
    }
  };
}

function buildUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE}${normalizedPath}`;
}

async function parseErrorResponse(response: Response): Promise<ApiError> {
  try {
    const data = (await response.json()) as {
      error?: string | { message?: string; code?: string };
      message?: string;
      code?: string;
      field?: string;
    };

    const rawError = data.error;
    const message =
      typeof rawError === 'string' && rawError.trim()
        ? rawError
        : typeof rawError === 'object' && rawError !== null && typeof rawError.message === 'string'
          ? rawError.message
          : typeof data.message === 'string' && data.message.trim()
            ? data.message
            : 'Não foi possível concluir sua solicitação.';

    const code =
      typeof data.code === 'string'
        ? data.code
        : typeof rawError === 'object' && rawError !== null && typeof rawError.code === 'string'
          ? rawError.code
          : 'API_ERROR';

    return new ApiError(response.status, message, code, data.field);
  } catch {
    return new ApiError(
      response.status,
      'Não foi possível comunicar com o servidor. Tente novamente.',
      'NETWORK_OR_PARSE_ERROR',
    );
  }
}

async function attemptSilentRefresh(): Promise<boolean> {
  if (!refreshInFlight) {
    refreshInFlight = fetch(buildUrl('/api/auth/refresh'), {
      method: 'POST',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

const SKIP_REFRESH_PATHS = new Set([
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/refresh',
  '/api/auth/logout',
]);

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  skipAutoRefresh?: boolean;
  signal?: AbortSignal;
}

/**
 * Central HTTP client for ALFA API with cookie credentials and automatic
 * single-flight access token refresh on 401 responses.
 */
export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const method = options.method ?? 'GET';
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  let serializedBody: string | undefined;
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    serializedBody = JSON.stringify(options.body);
  }

  const execute = () =>
    fetch(buildUrl(path), {
      method,
      credentials: 'include',
      headers,
      body: serializedBody,
      signal: options.signal,
    });

  let response: Response;
  try {
    response = await execute();
  } catch {
    throw new ApiError(0, 'Sem conexão com o servidor. Verifique sua internet.', 'NETWORK_ERROR');
  }

  const canRetryWithRefresh =
    response.status === 401 &&
    !options.skipAutoRefresh &&
    !SKIP_REFRESH_PATHS.has(path);

  if (canRetryWithRefresh) {
    const refreshed = await attemptSilentRefresh();
    if (refreshed) {
      response = await execute();
    } else if (onSessionExpired) {
      onSessionExpired();
    }
  }

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
