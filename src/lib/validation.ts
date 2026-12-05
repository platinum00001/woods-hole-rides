import { siteConfig, type SiteConfig } from "@/config/site";
import { civilDayDiff, formatCivilDate, isValidCivilDate, isValidClock, zonedTimeToUtc } from "@/lib/time";

export class BookingValidationError extends Error {
  fieldErrors: Record<string, string>;

  constructor(message: string, fieldErrors: Record<string, string>) {
    super(message);
    this.name = "BookingValidationError";
    this.fieldErrors = fieldErrors;
  }
}

export interface BookingInput {
  customerName: string;
  phone: string;
  email: string;
  pickup: string;
  dropoff: string;
  date: string;
  time: string;
  passengers: number;
  luggage: string;
  specialRequests: string;
}

export interface ValidatedBooking extends BookingInput {
  pickupTime: Date;
}

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function clean(value: string): string {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim();
}

export function validateBooking(
  raw: unknown,
  now: Date,
  config: SiteConfig = siteConfig,
): ValidatedBooking {
  const body = asRecord(raw);
  const fieldErrors: Record<string, string> = {};
  const customerName = clean(text(body.customerName ?? body.name));
  const phone = clean(text(body.phone));
  const email = clean(text(body.email)).toLowerCase();
  const pickup = clean(text(body.pickup ?? body.pickupAddress));
  const dropoff = clean(text(body.dropoff ?? body.dropoffAddress ?? body.dropOff));
  const date = clean(text(body.date));
  const time = clean(text(body.time));
  const luggage = clean(text(body.luggage ?? body.luggageNotes));
  const specialRequests = clean(text(body.specialRequests ?? body.notes));

  if (customerName.length < 2 || customerName.length > 80) {
    fieldErrors.customerName = "Enter the passenger's name.";
  }
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 20) {
    fieldErrors.phone = "Enter a phone number we can call.";
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
    fieldErrors.email = "Enter an email address.";
  }
  if (pickup.length < 5 || pickup.length > 200) {
    fieldErrors.pickup = "Enter a full pickup address.";
  }
  if (dropoff.length < 5 || dropoff.length > 200) {
    fieldErrors.dropoff = "Enter a full drop-off address.";
  }
  if (luggage.length > 300) fieldErrors.luggage = "Keep luggage notes under 300 characters.";
  if (specialRequests.length > 1000) {
    fieldErrors.specialRequests = "Keep special requests under 1000 characters.";
  }

  const passengersRaw = body.passengers;
  const passengers =
    typeof passengersRaw === "number"
      ? passengersRaw
      : typeof passengersRaw === "string" && passengersRaw.trim() !== ""
        ? Number(passengersRaw)
        : NaN;
  if (!Number.isInteger(passengers) || passengers < 1 || passengers > config.scheduling.maxPassengers) {
    fieldErrors.passengers = `Enter a party size from 1 to ${config.scheduling.maxPassengers}.`;
  }

  let pickupTime: Date | null = null;
  if (!isValidCivilDate(date) || !isValidClock(time)) {
    fieldErrors.date = "Enter a real date and time.";
    fieldErrors.time = "Use a valid time of day.";
  } else {
    pickupTime = zonedTimeToUtc(date, time, config.scheduling.timeZone);
    if (!pickupTime) {
      fieldErrors.time = "That time does not exist (daylight saving). Choose another time.";
    } else {
      const earliest = now.getTime() + config.scheduling.minLeadMinutes * 60000;
      if (pickupTime.getTime() <= earliest) {
        fieldErrors.time = "Choose a pickup time in the future.";
      }
      const today = formatCivilDate(now, config.scheduling.timeZone);
      if (civilDayDiff(date, today) > config.scheduling.maxAdvanceDays) {
        fieldErrors.date = `Bookings can be made up to ${config.scheduling.maxAdvanceDays} days ahead.`;
      }
    }
  }

  if (Object.keys(fieldErrors).length > 0 || !pickupTime) {
    throw new BookingValidationError("Please check the form and try again.", fieldErrors);
  }

  return {
    customerName,
    phone,
    email,
    pickup,
    dropoff,
    date,
    time,
    passengers,
    luggage,
    specialRequests,
    pickupTime,
  };
}
