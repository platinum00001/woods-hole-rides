import { NextResponse } from "next/server";
import { BookingNotFoundError, getBookingService } from "@/lib/booking";
import { requireAdmin } from "@/lib/adminGuard";
import { ScheduleBusyError } from "@/lib/storage/types";
import { BookingValidationError } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const { id } = await context.params;
  let body: { action?: string; date?: string; time?: string };
  try {
    body = (await request.json()) as { action?: string; date?: string; time?: string };
  } catch {
    return NextResponse.json({ error: "The request could not be read." }, { status: 400 });
  }

  try {
    const booking = getBookingService();
    if (body.action === "cancel") return NextResponse.json(await booking.cancel(id));
    if (body.action === "confirm") return NextResponse.json(await booking.confirm(id));
    if (body.action === "reschedule") {
      if (!body.date || !body.time) {
        return NextResponse.json({ error: "Choose a date and time." }, { status: 400 });
      }
      return NextResponse.json(await booking.reschedule(id, body.date, body.time));
    }
    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  } catch (error) {
    if (error instanceof BookingNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof BookingValidationError) {
      return NextResponse.json({ error: error.message, fieldErrors: error.fieldErrors }, { status: 400 });
    }
    if (error instanceof ScheduleBusyError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("[woods-hole-rides] admin action failed", error);
    return NextResponse.json({ error: "The schedule could not be updated." }, { status: 500 });
  }
}
