import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ADMIN_COOKIE, isValidAdminToken } from "@/lib/adminAuth";

export function cookieSecure(request: Request): boolean {
  const forwarded = request.headers.get("x-forwarded-proto");
  if (forwarded) return forwarded.split(",")[0]?.trim() === "https";
  return new URL(request.url).protocol === "https:";
}

export function adminCookieOptions(request: Request) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: cookieSecure(request),
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  };
}

/** Null when the request is allowed. Otherwise a response to return as-is. */
export async function requireAdmin(): Promise<NextResponse | null> {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) {
    return NextResponse.json(
      { error: "Set ADMIN_PASSWORD to open the schedule.", configured: false },
      { status: 503 },
    );
  }
  const store = await cookies();
  if (!isValidAdminToken(store.get(ADMIN_COOKIE)?.value, password)) {
    return NextResponse.json({ error: "Sign in required.", configured: true }, { status: 401 });
  }
  return null;
}
