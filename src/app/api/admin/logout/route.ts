import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ADMIN_COOKIE } from "@/lib/adminAuth";
import { adminCookieOptions } from "@/lib/adminGuard";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const store = await cookies();
  store.set(ADMIN_COOKIE, "", { ...adminCookieOptions(request), maxAge: 0 });
  return NextResponse.json({ ok: true });
}
