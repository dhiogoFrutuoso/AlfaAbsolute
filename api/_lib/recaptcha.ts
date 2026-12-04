import {
  getAllowedRecaptchaHostnames,
  getRecaptchaMinScore,
  getRequiredEnv,
} from './env.js';

interface RecaptchaSiteVerifyResponse {
  success: boolean;
  score?: number;
  action?: string;
  challenge_ts?: string;
  hostname?: string;
  'error-codes'?: string[];
}

export interface RecaptchaVerificationResult {
  valid: boolean;
  score: number | null;
  action: string | null;
  hostname: string | null;
  reason?: string;
}

const SITEVERIFY_URL = 'https://www.google.com/recaptcha/api/siteverify';

/**
 * Verifies a Google reCAPTCHA v3 token server-side against Google's siteverify API.
 * Validates: success === true, expected action, allowed hostname, and score >= minScore.
 */
export async function verifyRecaptchaV3(
  token: string,
  expectedAction: 'login' | 'register',
  remoteIp?: string,
): Promise<RecaptchaVerificationResult> {
  const secret = getRequiredEnv('RECAPTCHA_SECRET_KEY');
  const minScore = getRecaptchaMinScore();
  const allowedHostnames = getAllowedRecaptchaHostnames();

  const body = new URLSearchParams({
    secret,
    response: token,
  });

  if (remoteIp && remoteIp !== 'unknown') {
    body.set('remoteip', remoteIp);
  }

  let data: RecaptchaSiteVerifyResponse;
  try {
    const response = await fetch(SITEVERIFY_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
    });

    if (!response.ok) {
      return {
        valid: false,
        score: null,
        action: null,
        hostname: null,
        reason: `siteverify_http_${response.status}`,
      };
    }

    data = (await response.json()) as RecaptchaSiteVerifyResponse;
  } catch {
    return {
      valid: false,
      score: null,
      action: null,
      hostname: null,
      reason: 'siteverify_network_error',
    };
  }

  const score = typeof data.score === 'number' ? data.score : null;
  const action = typeof data.action === 'string' ? data.action : null;
  const hostname = typeof data.hostname === 'string' ? data.hostname.toLowerCase() : null;

  if (!data.success) {
    return {
      valid: false,
      score,
      action,
      hostname,
      reason: `google_rejected:${(data['error-codes'] ?? []).join(',') || 'unknown'}`,
    };
  }

  if (action !== expectedAction) {
    return {
      valid: false,
      score,
      action,
      hostname,
      reason: 'action_mismatch',
    };
  }

  if (!hostname || !allowedHostnames.includes(hostname)) {
    return {
      valid: false,
      score,
      action,
      hostname,
      reason: 'hostname_not_allowed',
    };
  }

  if (score === null || score < minScore) {
    return {
      valid: false,
      score,
      action,
      hostname,
      reason: 'score_below_threshold',
    };
  }

  return {
    valid: true,
    score,
    action,
    hostname,
  };
}
