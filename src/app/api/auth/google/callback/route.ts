import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { queryOne } from "@/lib/db";
import { createSession, hashPassword } from "@/lib/auth";
import { getAppUrl, secureCookie, OAUTH_STATE_COOKIE } from "@/lib/config";

function readCookie(request: Request, name: string): string | undefined {
  return request.headers
    .get("cookie")
    ?.split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");

  const origin = getAppUrl(new URL(request.url).origin);
  const redirectUri = `${origin}/api/auth/google/callback`;

  const clearState = (res: NextResponse) => {
    res.cookies.set(OAUTH_STATE_COOKIE, "", { path: "/", maxAge: 0 });
    return res;
  };

  // CSRF: the state we set in /api/auth/google/start must match the cookie.
  const cookieState = readCookie(request, OAUTH_STATE_COOKIE);
  if (!state || !cookieState || state !== cookieState) {
    return clearState(NextResponse.redirect(`${origin}/login?error=invalid_state`));
  }

  if (!code) {
    return clearState(NextResponse.redirect(`${origin}/login?error=missing_code`));
  }

  // Exchange code for tokens
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });

  const tokenData = await tokenRes.json();
  if (!tokenRes.ok || !tokenData.access_token) {
    return clearState(NextResponse.redirect(`${origin}/login?error=token_exchange_failed`));
  }

  // Fetch Google user profile
  const userRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });

  const googleUser = await userRes.json();
  if (!userRes.ok || !googleUser.email) {
    return clearState(NextResponse.redirect(`${origin}/login?error=failed_to_get_user`));
  }

  // Only trust an email Google has actually verified.
  if (googleUser.email_verified === false) {
    return clearState(NextResponse.redirect(`${origin}/login?error=email_not_verified`));
  }

  const email = String(googleUser.email).trim().toLowerCase();

  // Find existing user by email
  let user = await queryOne<{ id: string; email: string; name: string }>(
    "SELECT id, email, name FROM users WHERE email = $1",
    [email]
  );

  // Create new user if not found
  if (!user) {
    const randomPassword = randomBytes(32).toString("hex");
    const passwordHash = await hashPassword(randomPassword);
    const displayName = googleUser.name || email.split("@")[0];

    user = await queryOne<{ id: string; email: string; name: string }>(
      `INSERT INTO users (email, password_hash, name, avatar_url, email_verified)
       VALUES ($1, $2, $3, $4, true)
       RETURNING id, email, name`,
      [email, passwordHash, displayName, googleUser.picture || null]
    );

    if (user) {
      await queryOne(
        `INSERT INTO profiles (id, name, avatar_url) VALUES ($1, $2, $3) ON CONFLICT (id) DO NOTHING`,
        [user.id, displayName, googleUser.picture || null]
      );
    }
  } else {
    // Google verified the mailbox, so mark the account verified.
    await queryOne("UPDATE users SET email_verified = true WHERE id = $1", [user.id]);
  }

  if (!user) {
    return clearState(NextResponse.redirect(`${origin}/login?error=failed_to_create_user`));
  }

  // Create session and set cookie
  const token = await createSession({ id: user.id, email: user.email, name: user.name });

  const response = NextResponse.redirect(`${origin}/homepage`);
  response.cookies.set(OAUTH_STATE_COOKIE, "", { path: "/", maxAge: 0 });
  response.cookies.set("mms_session", token, {
    httpOnly: true,
    secure: secureCookie(),
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 7,
    path: "/",
  });

  return response;
}
