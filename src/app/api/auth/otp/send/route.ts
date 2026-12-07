import { NextResponse } from "next/server";
import { queryOne } from "@/lib/db";
import { createOtp, verifyLookupToken } from "@/lib/otp";
import { sendOtpEmail, type OtpPurpose } from "@/lib/mailer";
import { rateLimit, clientIp, rateLimitPayload } from "@/lib/rate-limit";
import { normalizeEmail } from "@/lib/validation";

const PURPOSES: OtpPurpose[] = ["register", "password-reset"];

interface NameRow {
  id: string;
  name: string;
  email: string;
  email_verified: boolean;
}

/**
 * Send (or resend) an OTP email.
 *
 * - `purpose: "register"` uses `email` (account must exist and be unverified).
 * - `purpose: "password-reset"` uses a `lookupToken` from /api/user/find-account.
 *
 * Unknown accounts/tokens receive a generic success so responses can't be used
 * to enumerate registered emails.
 */
export async function POST(request: Request) {
  let body: { email?: string; purpose?: OtpPurpose; lookupToken?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const { email, purpose, lookupToken } = body;
  if (!purpose || !PURPOSES.includes(purpose)) {
    return NextResponse.json({ error: "Invalid OTP purpose" }, { status: 400 });
  }

  const ip = clientIp(request);
  const limit = await rateLimit(`otp:send:ip:${ip}`, 10, 60 * 60);
  if (!limit.allowed) {
    return NextResponse.json(rateLimitPayload(limit.retryAfter), { status: 429 });
  }

  let user: NameRow | null = null;

  if (purpose === "password-reset") {
    const payload = lookupToken ? await verifyLookupToken(lookupToken) : null;
    if (!payload) return NextResponse.json({ success: true, purpose });
    user = await queryOne<NameRow>(
      "SELECT id, name, email, email_verified FROM users WHERE id = $1",
      [payload.userId]
    );
  } else {
    const normalized = normalizeEmail(email);
    if (!normalized) {
      return NextResponse.json({ error: "Email is required" }, { status: 400 });
    }
    user = await queryOne<NameRow>(
      "SELECT id, name, email, email_verified FROM users WHERE email = $1",
      [normalized]
    );
    if (!user) return NextResponse.json({ success: true, purpose });
    if (user.email_verified) {
      return NextResponse.json({ error: "This email is already verified" }, { status: 409 });
    }
  }

  if (!user || !user.email) {
    return NextResponse.json({ success: true, purpose });
  }

  const otp = await createOtp(user.email, purpose);
  if (!otp.ok) {
    return NextResponse.json(
      { error: otp.error, retryAfter: otp.retryAfter },
      { status: otp.status }
    );
  }

  try {
    await sendOtpEmail({ to: user.email, name: user.name, code: otp.code, purpose });
  } catch (error) {
    console.error("[otp/send] email delivery failed:", error);
    return NextResponse.json(
      { error: "Could not send the email. Please try again." },
      { status: 502 }
    );
  }

  return NextResponse.json({ success: true, purpose });
}
