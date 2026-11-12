import { summariseError } from "./promptApi";

/**
 * Retry only capacity / transient cloud failures. Never retry App Check,
 * auth, or client 400s (including "invalid argument" and generic
 * Firebase "AI/fetch-error" wrappers around those).
 */
export function isRetryableError(err: unknown): boolean {
  const msg = summariseError(err);
  if (
    /app.?check|403|unauthenticated|attestation|recaptcha|invalid argument|INVALID_ARGUMENT|\b400\b|\b401\b|\b404\b/i.test(
      msg,
    )
  ) {
    return false;
  }
  return /\b(500|503|429|high demand|resource.?exhausted|unavailable|overloaded|try again later|internal|deadline exceeded|temporarily)\b/i.test(
    msg,
  );
}

export async function withRetry<T>(
  fn: (attempt: number) => Promise<T>,
  opts: {
    maxAttempts?: number;
    onRetry?: (info: {
      attempt: number;
      max: number;
      delayMs: number;
      error: unknown;
    }) => void;
  } = {},
): Promise<T> {
  const max = opts.maxAttempts ?? 4;
  let last: unknown;
  for (let attempt = 1; attempt <= max; attempt++) {
    try {
      return await fn(attempt);
    } catch (err) {
      last = err;
      if (!isRetryableError(err) || attempt === max) throw err;
      const delayMs =
        Math.min(1000 * 2 ** (attempt - 1), 8000) +
        Math.floor(Math.random() * 250);
      opts.onRetry?.({ attempt, max, delayMs, error: err });
      await new Promise((res) => setTimeout(res, delayMs));
    }
  }
  throw last;
}
