import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getAppUrl, secureCookie, OAUTH_STATE_COOKIE } from "@/lib/config";

/**
 * Kick off the Google OAuth flow.
 *
 * Always start here (never straight at accounts.google.com) so we can store a
 * CSRF `state` value in an httpOnly cookie that the callback validates.
 */
export async function GET(request: Request) {
  const clientId = process.env.GOOGLE_CLIENT_ID || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  if (!clientId) {
    return NextResponse.json({ error: "Google OAuth is not configured" }, { status: 500 });
  }

  const url = new URL(request.url);
  const origin = getAppUrl(url.origin);
  const redirectUri = `${origin}/api/auth/google/callback`;
  const state = randomUUID();

  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", "openid email profile");
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("prompt", "select_account");

  const response = NextResponse.redirect(authUrl.toString());
  response.cookies.set(OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    secure: secureCookie(),
    sameSite: "lax",
    maxAge: 10 * 60,
    path: "/",
  });
  return response;
}
