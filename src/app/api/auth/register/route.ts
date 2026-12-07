import { NextResponse } from "next/server";
import { queryOne } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { createOtp } from "@/lib/otp";
import { sendOtpEmail } from "@/lib/mailer";
import { rateLimit, clientIp, rateLimitPayload } from "@/lib/rate-limit";
import {
  normalizeEmail,
  normalizePhone,
  isEmail,
  sanitizeText,
  validatePassword,
} from "@/lib/validation";

export async function POST(request: Request) {
  let body: { email?: string; password?: string; name?: string; phone?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const ip = clientIp(request);
  const limit = await rateLimit(`register:ip:${ip}`, 5, 60 * 60);
  if (!limit.allowed) {
    return NextResponse.json(rateLimitPayload(limit.retryAfter), { status: 429 });
  }

  const email = normalizeEmail(body.email);
  const password = typeof body.password === "string" ? body.password : "";
  const name = sanitizeText(body.name, 100);
  const phone = normalizePhone(body.phone) || null;

  if (!email || !password || !name) {
    return NextResponse.json({ error: "Email, password, and name are required" }, { status: 400 });
  }

  if (!isEmail(email)) {
    return NextResponse.json({ error: "Please enter a valid email address" }, { status: 400 });
  }

  const passwordCheck = validatePassword(password);
  if (!passwordCheck.ok) {
    return NextResponse.json({ error: passwordCheck.error }, { status: 400 });
  }

  const existing = await queryOne("SELECT id, email_verified FROM users WHERE email = $1", [email]);
  if (existing) {
    return NextResponse.json(
      { error: "An account with this email already exists" },
      { status: 409 }
    );
  }

  if (phone) {
    const existingPhone = await queryOne("SELECT id FROM users WHERE phone = $1", [phone]);
    if (existingPhone) {
      return NextResponse.json(
        { error: "An account with this phone number already exists" },
        { status: 409 }
      );
    }
  }

  const passwordHash = await hashPassword(password);

  const user = await queryOne<{ id: string; email: string; name: string }>(
    `INSERT INTO users (email, password_hash, name, phone, email_verified)
     VALUES ($1, $2, $3, $4, false)
     RETURNING id, email, name`,
    [email, passwordHash, name, phone]
  );

  if (!user) {
    return NextResponse.json({ error: "Failed to create account" }, { status: 500 });
  }

  await queryOne(
    `INSERT INTO profiles (id, name, phone) VALUES ($1, $2, $3) ON CONFLICT (id) DO NOTHING`,
    [user.id, name, phone]
  );

  // Account stays unverified: no session cookie until the emailed OTP is confirmed.
  let otpSent = false;
  let warning: string | undefined;
  try {
    const otp = await createOtp(user.email, "register");
    if (otp.ok) {
      await sendOtpEmail({ to: user.email, name: user.name, code: otp.code, purpose: "register" });
      otpSent = true;
    } else {
      warning = otp.error;
    }
  } catch (error) {
    console.error("[register] OTP email failed:", error);
    warning = "We could not send the verification email. Please use “Resend code”.";
  }

  return NextResponse.json({ success: true, otpSent, warning });
}
