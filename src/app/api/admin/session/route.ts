import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ADMIN_COOKIE, isValidAdminToken } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

export async function GET() {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) {
    return NextResponse.json(
      { ok: false, configured: false, error: "Set ADMIN_PASSWORD to open the schedule." },
      { status: 503 },
    );
  }
  const store = await cookies();
  const ok = isValidAdminToken(store.get(ADMIN_COOKIE)?.value, password);
  if (!ok) return NextResponse.json({ ok: false, configured: true }, { status: 401 });
  return NextResponse.json({ ok: true, configured: true });
}
