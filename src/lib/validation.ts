/** Shared input validation / sanitisation helpers. */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(email: unknown): string {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

export function isEmail(email: string): boolean {
  return email.length <= 254 && EMAIL_RE.test(email);
}

export function normalizePhone(phone: unknown): string {
  if (typeof phone !== "string") return "";
  return phone.replace(/[^\d+]/g, "").slice(0, 20);
}

export function sanitizeText(value: unknown, maxLength = 200): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLength);
}

export const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

export interface ValidationResult {
  ok: boolean;
  error?: string;
}

/**
 * Server-side password policy. Intentionally a little more lenient than the UI
 * meter (letters + numbers + length) so we don't reject legitimate existing
 * users, while still blocking trivially weak passwords.
 */
export function validatePassword(password: unknown): ValidationResult {
  if (typeof password !== "string" || password.length === 0) {
    return { ok: false, error: "Password is required" };
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return { ok: false, error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` };
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return { ok: false, error: "Password is too long" };
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return { ok: false, error: "Password must contain at least one letter and one number" };
  }
  return { ok: true };
}

const AVATAR_DATA_URL_RE = /^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/;
const MAX_AVATAR_URL_LENGTH = 3 * 1024 * 1024; // ~2MB image as base64

/**
 * Only allow inline image data URLs or https URLs. Rejects `javascript:`,
 * `data:text/html`, relative/unsafe schemes, etc.
 */
export function isValidAvatarUrl(value: unknown): boolean {
  if (value === null || value === undefined || value === "") return true;
  if (typeof value !== "string" || value.length > MAX_AVATAR_URL_LENGTH) return false;
  if (AVATAR_DATA_URL_RE.test(value)) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:";
  } catch {
    return false;
  }
}

export function isValidDate(value: unknown): boolean {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function isValidMonth(value: unknown): boolean {
  return typeof value === "string" && /^\d{4}-\d{2}$/.test(value);
}
