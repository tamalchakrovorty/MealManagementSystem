import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireMessMembership } from "@/lib/auth";
import { invalidateTags } from "@/lib/server-cache";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const messId = searchParams.get("mess_id");
  const date = searchParams.get("date");

  if (!messId || !date)
    return NextResponse.json({ error: "mess_id and date required" }, { status: 400 });

  const auth = await requireMessMembership(messId);
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const rows = await query(
    `SELECT breakfast, lunch, dinner FROM menus WHERE mess_id = $1 AND date = $2`,
    [messId, date]
  );

  const raw = (rows as any[])[0] || { breakfast: "", lunch: "", dinner: "" };
  const menu = {
    breakfast_menu: raw.breakfast || "",
    lunch_menu: raw.lunch || "",
    dinner_menu: raw.dinner || "",
  };
  return NextResponse.json({ menu });
}

export async function POST(request: Request) {
  const { mess_id, date, breakfast_menu, lunch_menu, dinner_menu } = await request.json();
  if (!mess_id || !date)
    return NextResponse.json({ error: "mess_id and date required" }, { status: 400 });

  const auth = await requireMessMembership(mess_id, ["manager", "moderator"]);
  if (auth.error) return NextResponse.json({ error: auth.error }, { status: auth.status });

  await query(
    `INSERT INTO menus (mess_id, date, breakfast, lunch, dinner)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (mess_id, date)
     DO UPDATE SET breakfast = EXCLUDED.breakfast, lunch = EXCLUDED.lunch, dinner = EXCLUDED.dinner`,
    [mess_id, date, breakfast_menu || "", lunch_menu || "", dinner_menu || ""]
  );

  invalidateTags(["menus"]);

  return NextResponse.json({ success: true });
}
