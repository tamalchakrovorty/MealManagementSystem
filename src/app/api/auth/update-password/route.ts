import { NextResponse } from "next/server";
import { queryOne } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { verifyResetToken } from "@/lib/otp";
import { validatePassword } from "@/lib/validation";

export async function POST(request: Request) {
  const { resetToken, newPassword } = await request.json();

  if (!resetToken || !newPassword) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  const payload = await verifyResetToken(resetToken);
  if (!payload) {
    return NextResponse.json(
      { error: "This reset request is invalid or has expired. Please start over." },
      { status: 403 }
    );
  }

  const passwordCheck = validatePassword(newPassword);
  if (!passwordCheck.ok) {
    return NextResponse.json({ error: passwordCheck.error }, { status: 400 });
  }

  const passwordHash = await hashPassword(newPassword);
  const updated = await queryOne<{ id: string }>(
    "UPDATE users SET password_hash = $1 WHERE id = $2 RETURNING id",
    [passwordHash, payload.userId]
  );

  if (!updated) {
    return NextResponse.json({ error: "Account no longer exists" }, { status: 404 });
  }

  return NextResponse.json({ success: true });
}
