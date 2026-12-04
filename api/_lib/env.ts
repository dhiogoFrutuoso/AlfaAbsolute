const DEFAULT_PROD_ORIGINS = ['https://alfa-absolute.vercel.app'];
const DEFAULT_DEV_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
];

function parseCsv(value: string | undefined): string[] {
  if (!value) return [];
  return value
    .split(',')
    .map((entry) => entry.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

export function isProduction(): boolean {
  return process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production';
}

export function getRequiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export function getAllowedOrigins(): string[] {
  const configured = parseCsv(process.env.ALLOWED_ORIGINS);
  if (configured.length > 0) {
    return configured;
  }
  return isProduction() ? DEFAULT_PROD_ORIGINS : [...DEFAULT_PROD_ORIGINS, ...DEFAULT_DEV_ORIGINS];
}

export function getAllowedRecaptchaHostnames(): string[] {
  const configured = parseCsv(process.env.RECAPTCHA_ALLOWED_HOSTNAMES);
  if (configured.length > 0) {
    return configured.map((h) => h.toLowerCase());
  }

  const hostnames = new Set<string>();
  for (const origin of getAllowedOrigins()) {
    try {
      hostnames.add(new URL(origin).hostname.toLowerCase());
    } catch {
      // Ignore malformed origin entries
    }
  }
  return Array.from(hostnames);
}

export function getRecaptchaMinScore(): number {
  const raw = process.env.RECAPTCHA_MIN_SCORE;
  if (!raw) return 0.5;
  const parsed = Number.parseFloat(raw);
  if (Number.isNaN(parsed) || parsed < 0 || parsed > 1) {
    return 0.5;
  }
  return parsed;
}

export function getMongoDbName(): string {
  return process.env.MONGODB_DB_NAME?.trim() || 'alfa_absolute';
}

export function getUpstashConfig(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ''), token };
}
