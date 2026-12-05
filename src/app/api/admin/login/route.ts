import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ADMIN_COOKIE, adminToken, passwordsMatch } from "@/lib/adminAuth";
import { adminCookieOptions } from "@/lib/adminGuard";
import { clientKey, rateLimit } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!rateLimit(`admin-login:${clientKey(request)}`, 8, 10 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many sign-in attempts. Wait a few minutes." }, { status: 429 });
  }
  const password = process.env.ADMIN_PASSWORD;
  if (!password) {
    return NextResponse.json(
      { error: "Set ADMIN_PASSWORD to open the schedule.", configured: false },
      { status: 503 },
    );
  }
  let supplied = "";
  try {
    const body = (await request.json()) as { password?: unknown };
    if (typeof body.password === "string") supplied = body.password;
  } catch {
    supplied = "";
  }
  if (!passwordsMatch(supplied, password)) {
    return NextResponse.json({ error: "That password is not right." }, { status: 401 });
  }
  const store = await cookies();
  store.set(ADMIN_COOKIE, adminToken(password), adminCookieOptions(request));
  return NextResponse.json({ ok: true });
}
