import type { RideRecord, RideStatus } from "@/lib/storage/types";

export const RIDE_HEADERS = [
  "id",
  "vehicle",
  "customer",
  "phone",
  "email",
  "pickup",
  "dropoff",
  "pickup_time",
  "trip_minutes",
  "block_start",
  "block_end",
  "status",
  "notes",
  "created_at",
] as const;

export const NEEDS_HEADERS = [
  "id",
  "customer",
  "phone",
  "email",
  "pickup",
  "dropoff",
  "pickup_time",
  "passengers",
  "luggage",
  "special_requests",
  "notes",
  "created_at",
] as const;

export const VEHICLE_HEADERS = ["id", "name", "active", "home_base"] as const;

export const SHEET_TITLES = ["Rides", "Needs Scheduling", "Vehicles", "Meta"] as const;

const STATUSES = new Set<RideStatus>(["confirmed", "pending", "canceled"]);

export function buildNotes(
  ride: Pick<RideRecord, "passengers" | "luggage" | "specialRequests" | "scheduleBasis">,
): string {
  const lines = [
    `Passengers: ${ride.passengers}`,
    `Luggage: ${ride.luggage.trim() || "none given"}`,
  ];
  const special = ride.specialRequests.replace(/\s+/g, " ").trim();
  if (special) lines.push(`Special requests: ${special}`);
  if (ride.scheduleBasis) lines.push(`Schedule basis: ${ride.scheduleBasis}`);
  return lines.join("\n");
}

function lineValue(notes: string, label: string): string | null {
  const line = notes.split(/\r?\n/).find((item) => item.startsWith(`${label}:`));
  if (!line) return null;
  return line.slice(label.length + 1).trim();
}

export function parseNotes(notes: string): Pick<
  RideRecord,
  "passengers" | "luggage" | "specialRequests" | "scheduleBasis"
> {
  const passengers = Number(lineValue(notes, "Passengers"));
  const luggageRaw = lineValue(notes, "Luggage");
  const basis = lineValue(notes, "Schedule basis");
  return {
    passengers: Number.isInteger(passengers) && passengers > 0 ? passengers : 1,
    luggage: !luggageRaw || luggageRaw === "none given" ? "" : luggageRaw,
    specialRequests: lineValue(notes, "Special requests") ?? "",
    scheduleBasis: basis === "google" || basis === "estimate" ? basis : null,
  };
}

export function rideToRow(ride: RideRecord): string[] {
  return [
    ride.id,
    ride.vehicleId ?? "",
    ride.customerName,
    ride.phone,
    ride.email,
    ride.pickup,
    ride.dropoff,
    ride.pickupTime,
    ride.tripMinutes == null ? "" : String(ride.tripMinutes),
    ride.blockStart ?? "",
    ride.blockEnd ?? "",
    ride.status,
    ride.notes,
    ride.createdAt,
  ];
}

export function rowToRide(row: string[]): RideRecord | null {
  const cells = RIDE_HEADERS.map((_, index) => row[index] ?? "");
  const status = cells[11] as RideStatus;
  if (!cells[0] || !STATUSES.has(status)) return null;
  const tripRaw = cells[8];
  const tripMinutes = tripRaw === "" ? null : Number(tripRaw);
  const parsed = parseNotes(cells[12] ?? "");
  return {
    id: cells[0],
    vehicleId: cells[1] || null,
    customerName: cells[2] ?? "",
    phone: cells[3] ?? "",
    email: cells[4] ?? "",
    pickup: cells[5] ?? "",
    dropoff: cells[6] ?? "",
    pickupTime: cells[7] ?? "",
    tripMinutes: tripMinutes != null && Number.isFinite(tripMinutes) ? tripMinutes : null,
    blockStart: cells[9] || null,
    blockEnd: cells[10] || null,
    status,
    notes: cells[12] ?? "",
    createdAt: cells[13] ?? "",
    ...parsed,
  };
}

export function needsRow(ride: RideRecord): string[] {
  return [
    ride.id,
    ride.customerName,
    ride.phone,
    ride.email,
    ride.pickup,
    ride.dropoff,
    ride.pickupTime,
    String(ride.passengers),
    ride.luggage,
    ride.specialRequests,
    ride.notes,
    ride.createdAt,
  ];
}
