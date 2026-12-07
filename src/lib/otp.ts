import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { query, queryOne } from "./db";
import { getJwtSecret } from "./config";
import type { OtpPurpose } from "./mailer";

const OTP_TTL_SECONDS = 10 * 60;
const MAX_ATTEMPTS = 5;
const RESEND_COOLDOWN_SECONDS = 60;
const MAX_SENDS_PER_HOUR = 5;

function jwtSecret(): Uint8Array {
  return getJwtSecret();
}

export function normalizeEmail(email: string): string {
  return (email || "").trim().toLowerCase();
}

export function generateOtpCode(): string {
  return randomInt(0, 1000000).toString().padStart(6, "0");
}

export function hashOtp(email: string, purpose: OtpPurpose, code: string): string {
  return createHmac("sha256", jwtSecret())
    .update(`${purpose}:${normalizeEmail(email)}:${code}`)
    .digest("hex");
}

export type CreateOtpResult =
  | { ok: true; code: string }
  | { ok: false; error: string; status: number; retryAfter?: number };

export type VerifyOtpResult = { ok: true } | { ok: false; error: string; status: number };

interface OtpRow {
  id: string;
  code_hash: string;
  attempts: number;
  expires_at: Date;
  created_at: Date;
}

export async function createOtp(email: string, purpose: OtpPurpose): Promise<CreateOtpResult> {
  const normalized = normalizeEmail(email);
  if (!normalized) {
    return { ok: false, error: "Email is required", status: 400 };
  }

  await query("DELETE FROM email_otps WHERE expires_at < now() - interval '1 day'").catch(
    () => undefined
  );

  const latest = await queryOne<{ created_at: Date }>(
    "SELECT created_at FROM email_otps WHERE email = $1 AND purpose = $2 ORDER BY created_at DESC LIMIT 1",
    [normalized, purpose]
  );
  if (latest) {
    const elapsedSeconds = (Date.now() - new Date(latest.created_at).getTime()) / 1000;
    if (elapsedSeconds < RESEND_COOLDOWN_SECONDS) {
      const retryAfter = Math.max(1, Math.ceil(RESEND_COOLDOWN_SECONDS - elapsedSeconds));
      return {
        ok: false,
        error: `Please wait ${retryAfter}s before requesting a new code`,
        status: 429,
        retryAfter,
      };
    }
  }

  const hourly = await queryOne<{ count: number }>(
    `SELECT count(*)::int AS count FROM email_otps
     WHERE email = $1 AND purpose = $2 AND created_at > now() - interval '1 hour'`,
    [normalized, purpose]
  );
  if (hourly && hourly.count >= MAX_SENDS_PER_HOUR) {
    return {
      ok: false,
      error: "Too many codes requested. Please try again later.",
      status: 429,
      retryAfter: 3600,
    };
  }

  await query(
    "UPDATE email_otps SET consumed_at = now() WHERE email = $1 AND purpose = $2 AND consumed_at IS NULL",
    [normalized, purpose]
  );

  const code = generateOtpCode();
  const expiresAt = new Date(Date.now() + OTP_TTL_SECONDS * 1000);
  await query(
    "INSERT INTO email_otps (email, purpose, code_hash, expires_at) VALUES ($1, $2, $3, $4)",
    [normalized, purpose, hashOtp(normalized, purpose, code), expiresAt]
  );

  return { ok: true, code };
}

export async function verifyOtp(
  email: string,
  purpose: OtpPurpose,
  code: string
): Promise<VerifyOtpResult> {
  const normalized = normalizeEmail(email);
  const submitted = (code || "").trim();
  if (!/^\d{6}$/.test(submitted)) {
    return { ok: false, error: "Enter the 6-digit code", status: 400 };
  }

  const row = await queryOne<OtpRow>(
    `SELECT id, code_hash, attempts, expires_at, created_at FROM email_otps
     WHERE email = $1 AND purpose = $2 AND consumed_at IS NULL
     ORDER BY created_at DESC LIMIT 1`,
    [normalized, purpose]
  );

  if (!row) {
    return { ok: false, error: "No active code found. Please request a new one.", status: 400 };
  }
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    return { ok: false, error: "This code has expired. Please request a new one.", status: 400 };
  }
  if (row.attempts >= MAX_ATTEMPTS) {
    return {
      ok: false,
      error: "Too many failed attempts. Please request a new code.",
      status: 429,
    };
  }

  const expected = Buffer.from(row.code_hash, "hex");
  const actual = Buffer.from(hashOtp(normalized, purpose, submitted), "hex");
  const matches = expected.length === actual.length && timingSafeEqual(expected, actual);

  if (!matches) {
    await query("UPDATE email_otps SET attempts = attempts + 1 WHERE id = $1", [row.id]);
    return { ok: false, error: "Invalid code. Please try again.", status: 400 };
  }

  await query("UPDATE email_otps SET consumed_at = now() WHERE id = $1 AND consumed_at IS NULL", [
    row.id,
  ]);
  return { ok: true };
}

export async function createResetToken(userId: string): Promise<string> {
  return new SignJWT({ purpose: "password-reset" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime("15m")
    .sign(jwtSecret());
}

export async function verifyResetToken(token: string): Promise<{ userId: string } | null> {
  try {
    const { payload } = await jwtVerify(token, jwtSecret());
    if (payload.purpose !== "password-reset" || typeof payload.sub !== "string") return null;
    return { userId: payload.sub };
  } catch {
    return null;
  }
}

/**
 * Short-lived token issued by the account-lookup step so the reset flow can
 * reference the account without ever returning PII (email/phone/name) to the
 * client. The client echoes it back when verifying the OTP.
 */
export async function createLookupToken(userId: string): Promise<string> {
  return new SignJWT({ purpose: "password-reset-request" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime("15m")
    .sign(jwtSecret());
}

export async function verifyLookupToken(token: string): Promise<{ userId: string } | null> {
  try {
    const { payload } = await jwtVerify(token, jwtSecret());
    if (payload.purpose !== "password-reset-request" || typeof payload.sub !== "string") {
      return null;
    }
    return { userId: payload.sub };
  } catch {
    return null;
  }
}
