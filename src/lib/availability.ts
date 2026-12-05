import { addMinutes } from "@/lib/time";

/**
 * A confirmed ride holds a vehicle for four pieces of time:
 * 1. Deadhead from where the vehicle already is (previous drop-off, or the
 *    Falmouth base when the book is empty before this ride) to the pickup.
 * 2. The trip itself, pickup to drop-off.
 * 3. The drive from this drop-off to the next booked pickup, or back to
 *    the Falmouth base when nothing follows.
 * 4. A buffer (15 minutes unless config says otherwise) before the next pickup.
 *
 * A new request is accepted only when the vehicle can make the pickup from
 * its previous commitment and still reach the following pickup on time.
 * Pending and canceled rides do not occupy a vehicle. The first active
 * vehicle that can cover the trip gets it.
 */

export interface AssignmentRequest {
  pickup: string;
  dropoff: string;
  pickupTime: Date;
}

export interface ScheduledRide {
  id: string;
  vehicleId: string;
  pickup: string;
  dropoff: string;
  pickupTime: Date;
  tripMinutes: number;
  status: "confirmed" | "pending" | "canceled";
}

export interface VehicleInfo {
  id: string;
  name: string;
  active: boolean;
}

export interface AvailabilityOptions {
  bufferMinutes: number;
  baseAddress: string;
  driveMinutes: (from: string, to: string) => Promise<number>;
  excludeRideId?: string;
}

export interface BlockUpdate {
  id: string;
  blockStart: Date;
  blockEnd: Date;
}

export interface Conflict {
  vehicleId: string;
  rideId: string;
  otherRideId: string;
  detail: string;
}

interface VehicleAttempt {
  vehicleId: string;
  reason: string;
}

export type AssignmentResult =
  | {
      ok: true;
      vehicleId: string;
      tripMinutes: number;
      blockStart: Date;
      blockEnd: Date;
      deadheadInMinutes: number;
      deadheadOutMinutes: number;
      attempts: VehicleAttempt[];
    }
  | {
      ok: false;
      reason: "invalid-time" | "no-active-vehicle" | "no-vehicle-free";
      tripMinutes: number | null;
      attempts: VehicleAttempt[];
    };

async function driveMinutes(options: AvailabilityOptions, from: string, to: string): Promise<number> {
  const minutes = await options.driveMinutes(from, to);
  if (!Number.isFinite(minutes) || minutes < 0) {
    throw new Error(`Drive time from "${from}" to "${to}" was not a usable number.`);
  }
  return Math.ceil(minutes);
}

function ridesOnVehicle(
  rides: ScheduledRide[],
  vehicleId: string,
  excludeRideId: string | undefined,
): ScheduledRide[] {
  return rides
    .filter(
      (ride) =>
        ride.status === "confirmed" &&
        ride.vehicleId === vehicleId &&
        ride.id !== excludeRideId &&
        Number.isFinite(ride.pickupTime.getTime()) &&
        Number.isFinite(ride.tripMinutes) &&
        ride.tripMinutes >= 0,
    )
    .sort((a, b) => a.pickupTime.getTime() - b.pickupTime.getTime() || a.id.localeCompare(b.id));
}

export async function assignVehicle(
  request: AssignmentRequest,
  rides: ScheduledRide[],
  vehicles: VehicleInfo[],
  options: AvailabilityOptions,
): Promise<AssignmentResult> {
  if (!Number.isFinite(request.pickupTime.getTime())) {
    return { ok: false, reason: "invalid-time", tripMinutes: null, attempts: [] };
  }

  const buffer = Math.max(0, options.bufferMinutes);
  const active = vehicles.filter((vehicle) => vehicle.active);
  if (active.length === 0) {
    return { ok: false, reason: "no-active-vehicle", tripMinutes: null, attempts: [] };
  }

  const tripMinutes = await driveMinutes(options, request.pickup, request.dropoff);
  const attempts: VehicleAttempt[] = [];

  for (const vehicle of active) {
    const sorted = ridesOnVehicle(rides, vehicle.id, options.excludeRideId);
    const nextIndex = sorted.findIndex((ride) => ride.pickupTime.getTime() >= request.pickupTime.getTime());
    const next = nextIndex === -1 ? undefined : sorted[nextIndex];
    const prev = nextIndex === -1 ? sorted[sorted.length - 1] : sorted[nextIndex - 1];

    if (prev) {
      const previousFree = addMinutes(prev.pickupTime, prev.tripMinutes);
      const deadhead = await driveMinutes(options, prev.dropoff, request.pickup);
      const earliest = addMinutes(previousFree, deadhead + buffer);
      if (request.pickupTime.getTime() < earliest.getTime()) {
        attempts.push({
          vehicleId: vehicle.id,
          reason: "Cannot reach this pickup on time from the previous ride.",
        });
        continue;
      }
    }

    if (next) {
      const tripEnd = addMinutes(request.pickupTime, tripMinutes);
      const deadhead = await driveMinutes(options, request.dropoff, next.pickup);
      const arrival = addMinutes(tripEnd, deadhead + buffer);
      if (arrival.getTime() > next.pickupTime.getTime()) {
        attempts.push({
          vehicleId: vehicle.id,
          reason: "Cannot reach the next booked pickup on time.",
        });
        continue;
      }
    }

    const deadheadIn = await driveMinutes(options, prev ? prev.dropoff : options.baseAddress, request.pickup);
    const deadheadOut = await driveMinutes(options, request.dropoff, next ? next.pickup : options.baseAddress);
    return {
      ok: true,
      vehicleId: vehicle.id,
      tripMinutes,
      blockStart: addMinutes(request.pickupTime, -deadheadIn),
      blockEnd: addMinutes(request.pickupTime, tripMinutes + deadheadOut + buffer),
      deadheadInMinutes: deadheadIn,
      deadheadOutMinutes: deadheadOut,
      attempts,
    };
  }

  return { ok: false, reason: "no-vehicle-free", tripMinutes, attempts };
}

export async function recomputeBlocks(
  rides: ScheduledRide[],
  options: AvailabilityOptions,
): Promise<BlockUpdate[]> {
  const buffer = Math.max(0, options.bufferMinutes);
  const sorted = [...rides]
    .filter((ride) => ride.status === "confirmed" && ride.id !== options.excludeRideId)
    .sort((a, b) => a.pickupTime.getTime() - b.pickupTime.getTime() || a.id.localeCompare(b.id));

  const updates: BlockUpdate[] = [];
  for (let index = 0; index < sorted.length; index += 1) {
    const ride = sorted[index]!;
    const prev = sorted[index - 1];
    const next = sorted[index + 1];
    const deadheadIn = await driveMinutes(options, prev ? prev.dropoff : options.baseAddress, ride.pickup);
    const deadheadOut = await driveMinutes(options, ride.dropoff, next ? next.pickup : options.baseAddress);
    updates.push({
      id: ride.id,
      blockStart: addMinutes(ride.pickupTime, -deadheadIn),
      blockEnd: addMinutes(ride.pickupTime, ride.tripMinutes + deadheadOut + buffer),
    });
  }
  return updates;
}

export async function detectConflicts(
  rides: ScheduledRide[],
  vehicles: VehicleInfo[],
  options: AvailabilityOptions,
): Promise<Conflict[]> {
  const buffer = Math.max(0, options.bufferMinutes);
  const conflicts: Conflict[] = [];
  const vehicleIds = new Set<string>([
    ...vehicles.map((vehicle) => vehicle.id),
    ...rides.map((ride) => ride.vehicleId).filter(Boolean),
  ]);

  for (const vehicleId of vehicleIds) {
    const sorted = ridesOnVehicle(rides, vehicleId, options.excludeRideId);
    for (let index = 1; index < sorted.length; index += 1) {
      const prev = sorted[index - 1]!;
      const next = sorted[index]!;
      const previousFree = addMinutes(prev.pickupTime, prev.tripMinutes);
      const deadhead = await driveMinutes(options, prev.dropoff, next.pickup);
      const earliest = addMinutes(previousFree, deadhead + buffer);
      if (earliest.getTime() > next.pickupTime.getTime()) {
        conflicts.push({
          vehicleId,
          rideId: prev.id,
          otherRideId: next.id,
          detail: "The car cannot make the later pickup after the earlier drop-off and buffer.",
        });
      }
    }
  }
  return conflicts;
}

export async function suggestPickupTimes(
  request: AssignmentRequest,
  rides: ScheduledRide[],
  vehicles: VehicleInfo[],
  options: AvailabilityOptions & {
    stepMinutes: number;
    windowMinutes: number;
    maxSuggestions: number;
    now: Date;
  },
): Promise<Date[]> {
  const step = Math.max(1, options.stepMinutes);
  const steps = Math.floor(options.windowMinutes / step);
  const found: Date[] = [];

  for (let index = 1; index <= steps; index += 1) {
    for (const sign of [1, -1] as const) {
      const candidate = addMinutes(request.pickupTime, sign * index * step);
      if (candidate.getTime() <= options.now.getTime()) continue;
      const decision = await assignVehicle({ ...request, pickupTime: candidate }, rides, vehicles, options);
      if (decision.ok) found.push(candidate);
    }
    if (found.length >= options.maxSuggestions) break;
  }

  found.sort((a, b) => {
    const distanceA = Math.abs(a.getTime() - request.pickupTime.getTime());
    const distanceB = Math.abs(b.getTime() - request.pickupTime.getTime());
    if (distanceA !== distanceB) return distanceA - distanceB;
    return a.getTime() - b.getTime();
  });
  return found.slice(0, options.maxSuggestions);
}
