import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { requireMessMembership } from "@/lib/auth";
import { invalidateTags } from "@/lib/server-cache";

/**
 * Approve a pending join request.
 *
 * SECURITY: this endpoint previously trusted `mess_id`/`userId` from the body
 * and only required the caller to be logged in, letting any user add themselves
 * (or anyone else) to any mess. It now requires the caller to be a manager or
 * moderator of the target mess and verifies the request actually belongs to
 * that mess and user.
 */
export async function POST(request: Request) {
  let body: { requestId?: string; mess_id?: string; userId?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const { requestId, mess_id, userId } = body;
  if (!requestId || !mess_id || !userId) {
    return NextResponse.json(
      { error: "requestId, mess_id and userId are required" },
      { status: 400 }
    );
  }

  // Only managers/moderators of THIS mess may approve joins.
  const auth = await requireMessMembership(mess_id, ["manager", "moderator"]);
  if (auth.error) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const requestRow = await client.query(
      "SELECT id, mess_id, user_id, type, status FROM requests WHERE id = $1",
      [requestId]
    );
    const pending = requestRow.rows[0];
    if (
      !pending ||
      pending.mess_id !== mess_id ||
      pending.user_id !== userId ||
      pending.type !== "join"
    ) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Join request not found" }, { status: 404 });
    }

    const existingActive = await client.query(
      "SELECT id FROM memberships WHERE user_id = $1 AND status = 'active' AND mess_id != $2 LIMIT 1",
      [userId, mess_id]
    );
    if (existingActive.rows.length > 0) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { error: "You must leave your current mess before joining another." },
        { status: 400 }
      );
    }

    await client.query(
      `UPDATE requests SET status = 'approved', updated_at = NOW() WHERE id = $1`,
      [requestId]
    );

    const memberCount = await client.query(
      "SELECT COUNT(*)::int AS count FROM memberships WHERE mess_id = $1 AND status = 'active'",
      [mess_id]
    );
    const isEmpty = memberCount.rows[0]?.count === 0;

    let role = "member";
    if (isEmpty) {
      const formerCheck = await client.query(
        "SELECT id FROM memberships WHERE mess_id = $1 AND user_id = $2 AND status = 'left'",
        [mess_id, userId]
      );
      role = formerCheck.rows.length > 0 ? "manager" : "member";
    }

    await client.query(
      `INSERT INTO memberships (user_id, mess_id, role, status) VALUES ($1, $2, $3, 'active')
       ON CONFLICT (user_id, mess_id) DO UPDATE SET status = 'active', role = $3`,
      [userId, mess_id, role]
    );

    await client.query("COMMIT");
    invalidateTags(["members", "memberships", "notifications"]);

    const profile = await client.query("SELECT name FROM profiles WHERE id = $1", [userId]);
    const userName = profile.rows[0]?.name || "A member";

    const members = await client.query(
      `SELECT user_id FROM memberships WHERE mess_id = $1 AND status = 'active' AND user_id != $2`,
      [mess_id, userId]
    );
    for (const m of members.rows) {
      await client.query(
        `INSERT INTO notifications (user_id, mess_id, type, message) VALUES ($1, $2, 'join_accepted', $3)`,
        [m.user_id, mess_id, `${userName} has joined the mess.`]
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    console.error("[approve-join] failed:", error);
    return NextResponse.json({ error: "Could not approve the request" }, { status: 500 });
  } finally {
    client.release();
  }
}
