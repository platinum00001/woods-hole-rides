import { NextResponse } from "next/server";
import { getBookingService } from "@/lib/booking";
import { clientKey, rateLimit } from "@/lib/rateLimit";
import { ScheduleBusyError } from "@/lib/storage/types";
import { BookingValidationError } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!rateLimit(`book:${clientKey(request)}`, 8, 10 * 60 * 1000)) {
    return NextResponse.json(
      { error: "Too many requests. Please wait a few minutes and try again." },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "The form could not be read." }, { status: 400 });
  }

  try {
    const result = await getBookingService().create(body);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof BookingValidationError) {
      return NextResponse.json({ error: error.message, fieldErrors: error.fieldErrors }, { status: 400 });
    }
    if (error instanceof ScheduleBusyError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("[woods-hole-rides] booking failed", error);
    return NextResponse.json(
      { error: "Something went wrong while saving your request. Please try again." },
      { status: 500 },
    );
  }
}
