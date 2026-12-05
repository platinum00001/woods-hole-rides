import { NextResponse } from "next/server";
import { getBookingService } from "@/lib/booking";
import { requireAdmin } from "@/lib/adminGuard";
import { ScheduleBusyError } from "@/lib/storage/types";
import { BookingValidationError } from "@/lib/validation";
import { formatCivilDate } from "@/lib/time";
import { siteConfig } from "@/config/site";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const url = new URL(request.url);
  const date = url.searchParams.get("date") || formatCivilDate(new Date(), siteConfig.scheduling.timeZone);
  try {
    const schedule = await getBookingService().scheduleForDate(date);
    return NextResponse.json(schedule);
  } catch (error) {
    if (error instanceof BookingValidationError) {
      return NextResponse.json({ error: error.message, fieldErrors: error.fieldErrors }, { status: 400 });
    }
    if (error instanceof ScheduleBusyError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("[woods-hole-rides] schedule failed", error);
    return NextResponse.json({ error: "The schedule could not be loaded." }, { status: 500 });
  }
}
