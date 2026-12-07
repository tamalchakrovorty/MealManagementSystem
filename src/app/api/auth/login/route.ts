import { NextResponse } from "next/server";
import { queryOne } from "@/lib/db";
import { verifyPassword, createSession, setSessionCookie } from "@/lib/auth";
import { rateLimit, clientIp, rateLimitPayload } from "@/lib/rate-limit";
import { normalizeEmail } from "@/lib/validation";

export async function POST(request: Request) {
  let body: { email?: string; password?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const { email, password } = body;
  const identifier = typeof email === "string" ? email.trim() : "";
  const normalizedIdentifier = identifier.includes("@") ? normalizeEmail(identifier) : identifier;

  if (!normalizedIdentifier || !password) {
    return NextResponse.json(
      { error: "Email/phone and password are required" },
      { status: 400 }
    );
  }

  // Throttle by IP (broad) and by account identifier (targeted brute force).
  const ip = clientIp(request);
  const ipLimit = await rateLimit(`login:ip:${ip}`, 20, 15 * 60);
  if (!ipLimit.allowed) {
    return NextResponse.json(rateLimitPayload(ipLimit.retryAfter), { status: 429 });
  }
  const idLimit = await rateLimit(`login:id:${normalizedIdentifier}`, 10, 15 * 60);
  if (!idLimit.allowed) {
    return NextResponse.json(rateLimitPayload(idLimit.retryAfter), { status: 429 });
  }

  const user = await queryOne<{
    id: string;
    email: string;
    name: string;
    password_hash: string;
    email_verified: boolean;
  }>(
    "SELECT id, email, name, password_hash, email_verified FROM users WHERE email = $1 OR phone = $1",
    [normalizedIdentifier]
  );

  if (!user) {
    // Constant-ish response: still run a bcrypt comparison to reduce timing signal.
    await verifyPassword(
      password,
      "$2b$10$eQekxSKLs/PwoK/WCPd8FOUFFG8v1YCWbjCH.Bfb52h6emzd2Ore."
    );
    return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
  }

  const valid = await verifyPassword(password, user.password_hash);
  if (!valid) {
    return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
  }

  if (!user.email_verified) {
    return NextResponse.json(
      {
        error: "Please verify your email first",
        needsVerification: true,
        email: user.email,
      },
      { status: 403 }
    );
  }

  const token = await createSession({ id: user.id, email: user.email, name: user.name });
  await setSessionCookie(token);

  return NextResponse.json({ success: true });
}