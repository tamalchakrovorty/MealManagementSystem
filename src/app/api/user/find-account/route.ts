import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { queryOne } from "@/lib/db";
import { createLookupToken, createOtp } from "@/lib/otp";
import { sendOtpEmail } from "@/lib/mailer";
import { rateLimit, clientIp, rateLimitPayload } from "@/lib/rate-limit";
import { normalizeEmail, normalizePhone } from "@/lib/validation";

interface LookupUser {
  id: string;
  name: string;
  email: string;
}

/**
 * Begin the "forgot password" flow.
 *
 * SECURITY: this endpoint used to return the account's name/email/phone/avatar
 * and mess name to an unauthenticated caller, which was both a privacy leak and
 * an account-enumeration oracle. It now:
 *   - returns the same generic response whether or not the account exists,
 *   - never returns PII,
 *   - hands back an opaque, short-lived `lookupToken` used by later steps.
 * If an account is found, the OTP email is sent as part of this request.
 */
export async function POST(request: Request) {
  let body: { email?: string; phone?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const email = normalizeEmail(body.email);
  const phone = normalizePhone(body.phone);

  if (!email && !phone) {
    return NextResponse.json({ error: "Please enter email or phone number" }, { status: 400 });
  }

  const ip = clientIp(request);
  const limit = await rateLimit(`find:ip:${ip}`, 10, 60 * 60);
  if (!limit.allowed) {
    return NextResponse.json(rateLimitPayload(limit.retryAfter), { status: 429 });
  }

  let user: LookupUser | null = null;

  if (email && phone) {
    user = await queryOne<LookupUser>(
      "SELECT id, name, email FROM users WHERE email = $1 AND phone = $2",
      [email, phone]
    );
  } else if (email) {
    user = await queryOne<LookupUser>("SELECT id, name, email FROM users WHERE email = $1", [
      email,
    ]);
  } else {
    user = await queryOne<LookupUser>("SELECT id, name, email FROM users WHERE phone = $1", [
      phone,
    ]);
  }

  // Always issue a token. For unknown accounts the subject is a throwaway UUID,
  // so the caller cannot tell whether the account exists from the response.
  const token = await createLookupToken(user?.id ?? randomUUID());

  if (user?.email) {
    try {
      const otp = await createOtp(user.email, "password-reset");
      if (otp.ok) {
        await sendOtpEmail({
          to: user.email,
          name: user.name,
          code: otp.code,
          purpose: "password-reset",
        });
      }
    } catch (error) {
      // Never surface delivery details here (would leak account existence).
      console.error("[find-account] OTP delivery failed:", error);
    }
  }

  return NextResponse.json({ success: true, lookupToken: token });
}
