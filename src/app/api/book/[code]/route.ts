import { NextResponse } from "next/server";
import { getBookingService } from "@/lib/booking";
import { clientKey, rateLimit } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ code: string }> }) {
  if (!rateLimit(`lookup:${clientKey(request)}`, 30, 10 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }
  const { code } = await context.params;
  if (!/^WHR-[A-Z0-9]{6}$/.test(code)) {
    return NextResponse.json({ error: "That confirmation code was not found." }, { status: 404 });
  }
  const ride = await getBookingService().getByCode(code);
  if (!ride) return NextResponse.json({ error: "That confirmation code was not found." }, { status: 404 });
  return NextResponse.json({ ride });
}
