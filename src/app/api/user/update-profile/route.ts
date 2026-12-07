import { NextResponse } from "next/server";
import { queryOne } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { invalidateTags } from "@/lib/server-cache";
import { sanitizeText, normalizePhone, isValidAvatarUrl } from "@/lib/validation";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  let body: { name?: string; phone?: string; avatar_url?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const name = sanitizeText(body.name, 100);
  if (!name) return NextResponse.json({ error: "Name is required" }, { status: 400 });

  const phone = normalizePhone(body.phone) || null;
  const avatar = body.avatar_url ?? null;

  if (!isValidAvatarUrl(avatar)) {
    return NextResponse.json({ error: "Invalid avatar image" }, { status: 400 });
  }

  await queryOne("UPDATE profiles SET name = $1, phone = $2, avatar_url = $3 WHERE id = $4", [
    name,
    phone,
    avatar,
    user.id,
  ]);
  await queryOne("UPDATE users SET name = $1, phone = $2, avatar_url = $3 WHERE id = $4", [
    name,
    phone,
    avatar,
    user.id,
  ]);

  invalidateTags(["profile"]);

  return NextResponse.json({ success: true });
}
