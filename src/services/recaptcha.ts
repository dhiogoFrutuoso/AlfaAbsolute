declare global {
  interface Window {
    grecaptcha?: {
      ready: (callback: () => void) => void;
      execute: (siteKey: string, options: { action: string }) => Promise<string>;
    };
  }
}

export type RecaptchaAction = 'login' | 'register';

const RECAPTCHA_SCRIPT_ID = 'alfa-recaptcha-v3-script';
let loadPromise: Promise<void> | null = null;

function getSiteKey(): string {
  return (import.meta.env.VITE_RECAPTCHA_SITE_KEY ?? '').trim();
}

export function isRecaptchaConfigured(): boolean {
  return getSiteKey().length > 0;
}

export function preloadRecaptcha(): Promise<void> {
  const siteKey = getSiteKey();
  if (!siteKey) {
    return Promise.resolve();
  }

  if (window.grecaptcha) {
    return Promise.resolve();
  }

  if (loadPromise) {
    return loadPromise;
  }

  loadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.getElementById(RECAPTCHA_SCRIPT_ID) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => {
          loadPromise = null;
          reject(new Error('Não foi possível carregar o Google reCAPTCHA v3.'));
        },
        { once: true },
      );
      return;
    }

    const script = document.createElement('script');
    script.id = RECAPTCHA_SCRIPT_ID;
    script.src = `https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(siteKey)}`;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      loadPromise = null;
      reject(new Error('Não foi possível carregar o Google reCAPTCHA v3.'));
    };
    document.head.appendChild(script);
  });

  return loadPromise;
}

export async function executeRecaptcha(action: RecaptchaAction): Promise<string> {
  const siteKey = getSiteKey();
  if (!siteKey) {
    throw new Error(
      'Verificação de segurança indisponível: configure VITE_RECAPTCHA_SITE_KEY.',
    );
  }

  await preloadRecaptcha();

  return new Promise<string>((resolve, reject) => {
    const grecaptcha = window.grecaptcha;
    if (!grecaptcha) {
      reject(new Error('Google reCAPTCHA v3 não inicializado. Recarregue a página.'));
      return;
    }

    grecaptcha.ready(() => {
      grecaptcha
        .execute(siteKey, { action })
        .then((token) => {
          if (!token) {
            reject(new Error('Falha ao obter token de segurança.'));
            return;
          }
          resolve(token);
        })
        .catch(() => {
          reject(new Error('Falha na verificação de segurança. Tente novamente.'));
        });
    });
  });
}
