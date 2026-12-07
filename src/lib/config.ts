/**
 * Central configuration + environment validation.
 *
 * Kept intentionally dependency-free so it can be imported from Node route
 * handlers, React Server Components and middleware alike.
 */

/** The historical dev secret. Must never be used in production. */
export const DEV_JWT_SECRET = "mms-local-dev-secret-key-change-in-production";

const MIN_SECRET_LENGTH = 32;

/**
 * Resolve the JWT signing secret.
 *
 * Validation happens lazily (on first use) instead of at module import so that
 * `next build` and other tooling never require runtime secrets. In production a
 * missing/weak/default secret throws, which surfaces as a 500 rather than
 * silently issuing forgeable tokens.
 */
export function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  const isProd = process.env.NODE_ENV === "production";

  if (!secret) {
    if (isProd) {
      throw new Error(
        "JWT_SECRET is not set. Refusing to sign tokens with a default secret in production."
      );
    }
    return new TextEncoder().encode(DEV_JWT_SECRET);
  }

  if (isProd && secret === DEV_JWT_SECRET) {
    throw new Error(
      "JWT_SECRET is still the default development value. Generate a strong secret before deploying."
    );
  }

  if (isProd && secret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `JWT_SECRET must be at least ${MIN_SECRET_LENGTH} characters in production.`
    );
  }

  return new TextEncoder().encode(secret);
}

/** True when running as a production build. */
export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

/**
 * Canonical public URL of the app, without a trailing slash.
 * Falls back to the request origin when APP_URL is not configured.
 */
export function getAppUrl(fallbackOrigin?: string): string {
  const configured = (process.env.APP_URL || "").trim().replace(/\/+$/, "");
  if (configured) return configured;
  if (fallbackOrigin) return fallbackOrigin.replace(/\/+$/, "");
  return "";
}

/** Cookie security defaults derived from the environment. */
export function secureCookie(): boolean {
  return isProduction();
}

/** Name of the httpOnly cookie holding the OAuth CSRF `state` value. */
export const OAUTH_STATE_COOKIE = "mms_oauth_state";