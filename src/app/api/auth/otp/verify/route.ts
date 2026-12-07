import { NextResponse } from "next/server";
import { queryOne } from "@/lib/db";
import { createSession, setSessionCookie } from "@/lib/auth";
import { createResetToken, verifyOtp, verifyLookupToken } from "@/lib/otp";
import type { OtpPurpose } from "@/lib/mailer";
import { rateLimit, clientIp, rateLimitPayload } from "@/lib/rate-limit";
import { normalizeEmail } from "@/lib/validation";

const PURPOSES: OtpPurpose[] = ["register", "password-reset"];

interface UserRow {
  id: string;
  email: string;
  name: string;
}

export async function POST(request: Request) {
  let body: { email?: string; code?: string; purpose?: OtpPurpose; lookupToken?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const { email, code, purpose, lookupToken } = body;
  if (!purpose || !PURPOSES.includes(purpose)) {
    return NextResponse.json({ error: "Invalid OTP purpose" }, { status: 400 });
  }

  const ip = clientIp(request);
  const limit = await rateLimit(`otp:verify:ip:${ip}`, 30, 15 * 60);
  if (!limit.allowed) {
    return NextResponse.json(rateLimitPayload(limit.retryAfter), { status: 429 });
  }

  let user: UserRow | null = null;

  if (purpose === "password-reset") {
    const payload = lookupToken ? await verifyLookupToken(lookupToken) : null;
    if (!payload) {
      return NextResponse.json(
        { error: "Your reset session expired. Please start over." },
        { status: 403 }
      );
    }
    user = await queryOne<UserRow>("SELECT id, email, name FROM users WHERE id = $1", [
      payload.userId,
    ]);
  } else {
    const normalized = normalizeEmail(email);
    if (!normalized) {
      return NextResponse.json({ error: "Email is required" }, { status: 400 });
    }
    user = await queryOne<UserRow>("SELECT id, email, name FROM users WHERE email = $1", [
      normalized,
    ]);
  }

  // Generic error so the response can't confirm whether an account exists.
  if (!user) {
    return NextResponse.json({ error: "Invalid or expired code" }, { status: 400 });
  }

  const result = await verifyOtp(user.email, purpose, code || "");
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  await queryOne("UPDATE users SET email_verified = true WHERE id = $1", [user.id]);

  if (purpose === "register") {
    const token = await createSession({ id: user.id, email: user.email, name: user.name });
    await setSessionCookie(token);
    return NextResponse.json({ success: true });
  }

  // Receiving this code proves the mailbox is theirs.
  const resetToken = await createResetToken(user.id);
  return NextResponse.json({ success: true, resetToken });
}
