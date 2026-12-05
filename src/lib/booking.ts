import { siteConfig, type SiteConfig } from "@/config/site";
import {
  assignVehicle,
  detectConflicts,
  recomputeBlocks,
  suggestPickupTimes,
  type AvailabilityOptions,
  type ScheduledRide,
  type VehicleInfo,
} from "@/lib/availability";
import type { DriveTime, DriveTimeFn } from "@/lib/driveTime";
import { newConfirmationCode } from "@/lib/ids";
import { CONFIRMED_CUSTOMER_MESSAGE, PENDING_CUSTOMER_MESSAGE } from "@/lib/messages";
import { createNotifier, type NotificationHooks } from "@/lib/notifications";
import { buildNotes } from "@/lib/storage/sheetSchema";
import { getStorage } from "@/lib/storage";
import type { RideRecord, StorageAdapter } from "@/lib/storage/types";
import {
  addDaysCivil,
  formatCivilDate,
  formatClock,
  formatOffsetIso,
  formatWhen,
  zonedTimeToUtc,
} from "@/lib/time";
import { BookingValidationError, validateBooking, type ValidatedBooking } from "@/lib/validation";

export class BookingNotFoundError extends Error {
  constructor() {
    super("That ride was not found.");
    this.name = "BookingNotFoundError";
  }
}

export interface PublicRide {
  confirmationCode: string;
  status: RideRecord["status"];
  customerName: string;
  phone: string;
  email: string;
  pickup: string;
  dropoff: string;
  pickupTime: string;
  pickupTimeLabel: string;
  passengers: number;
  luggage: string;
  specialRequests: string;
  vehicleName: string | null;
  scheduleBasis: RideRecord["scheduleBasis"];
}

export interface BookingResult {
  status: "confirmed" | "pending";
  message: string;
  confirmationCode: string;
  suggestions: Array<{ pickupTime: string; label: string }>;
  ride: PublicRide;
  scheduleBasis: RideRecord["scheduleBasis"];
}

export interface AdminRide {
  id: string;
  status: RideRecord["status"];
  vehicleId: string | null;
  vehicleName: string | null;
  customerName: string;
  phone: string;
  email: string;
  pickup: string;
  dropoff: string;
  pickupTime: string;
  pickupTimeLabel: string;
  date: string;
  time: string;
  tripMinutes: number | null;
  blockStart: string | null;
  blockEnd: string | null;
  blockStartLabel: string | null;
  blockEndLabel: string | null;
  passengers: number;
  luggage: string;
  specialRequests: string;
  scheduleBasis: RideRecord["scheduleBasis"];
  notes: string;
  createdAt: string;
}

export interface ScheduleView {
  date: string;
  timeZone: string;
  bufferMinutes: number;
  vehicles: Array<{
    id: string;
    name: string;
    active: boolean;
    rides: AdminRide[];
    conflicts: Array<{ rideId: string; otherRideId: string; detail: string }>;
  }>;
  pending: AdminRide[];
}

export interface AdminActionResult {
  ok: boolean;
  message: string;
  ride: AdminRide;
}

export interface BookingServiceDeps {
  storage: StorageAdapter;
  resolveDrive: DriveTimeFn;
  notify?: NotificationHooks;
  now?: () => Date;
  config?: SiteConfig;
}

interface BasisTracker {
  driveMinutes: (from: string, to: string) => Promise<number>;
  current: () => "google" | "estimate";
}

function trackBasis(resolveDrive: DriveTimeFn): BasisTracker {
  let sawGoogle = false;
  let sawEstimate = false;
  return {
    async driveMinutes(from, to) {
      const result: DriveTime = await resolveDrive(from, to);
      if (result.source === "google") sawGoogle = true;
      else sawEstimate = true;
      return result.minutes;
    },
    current() {
      if (sawEstimate || !sawGoogle) return "estimate";
      return "google";
    },
  };
}

function toScheduled(rides: RideRecord[]): ScheduledRide[] {
  const scheduled: ScheduledRide[] = [];
  for (const ride of rides) {
    const pickupTime = new Date(ride.pickupTime);
    if (!ride.vehicleId || ride.tripMinutes == null || Number.isNaN(pickupTime.getTime())) continue;
    scheduled.push({
      id: ride.id,
      vehicleId: ride.vehicleId,
      pickup: ride.pickup,
      dropoff: ride.dropoff,
      pickupTime,
      tripMinutes: ride.tripMinutes,
      status: ride.status,
    });
  }
  return scheduled;
}

function vehicleName(vehicles: VehicleInfo[], id: string | null): string | null {
  if (!id) return null;
  return vehicles.find((vehicle) => vehicle.id === id)?.name ?? id;
}

export function createBookingService(deps: BookingServiceDeps) {
  const config = deps.config ?? siteConfig;
  const timeZone = config.scheduling.timeZone;
  const now = deps.now ?? (() => new Date());
  const notify = deps.notify ?? createNotifier();
  const storage = deps.storage;

  function options(driveMinutes: BasisTracker["driveMinutes"], excludeRideId?: string): AvailabilityOptions {
    return {
      bufferMinutes: config.scheduling.bufferMinutes,
      baseAddress: config.scheduling.baseAddress,
      driveMinutes,
      excludeRideId,
    };
  }

  function toPublic(ride: RideRecord, vehicles: VehicleInfo[]): PublicRide {
    const pickup = new Date(ride.pickupTime);
    return {
      confirmationCode: ride.id,
      status: ride.status,
      customerName: ride.customerName,
      phone: ride.phone,
      email: ride.email,
      pickup: ride.pickup,
      dropoff: ride.dropoff,
      pickupTime: ride.pickupTime,
      pickupTimeLabel: Number.isNaN(pickup.getTime()) ? ride.pickupTime : formatWhen(pickup, timeZone),
      passengers: ride.passengers,
      luggage: ride.luggage,
      specialRequests: ride.specialRequests,
      vehicleName: vehicleName(vehicles, ride.vehicleId),
      scheduleBasis: ride.scheduleBasis,
    };
  }

  function toAdmin(ride: RideRecord, vehicles: VehicleInfo[]): AdminRide {
    const pickup = new Date(ride.pickupTime);
    const blockStart = ride.blockStart ? new Date(ride.blockStart) : null;
    const blockEnd = ride.blockEnd ? new Date(ride.blockEnd) : null;
    return {
      id: ride.id,
      status: ride.status,
      vehicleId: ride.vehicleId,
      vehicleName: vehicleName(vehicles, ride.vehicleId),
      customerName: ride.customerName,
      phone: ride.phone,
      email: ride.email,
      pickup: ride.pickup,
      dropoff: ride.dropoff,
      pickupTime: ride.pickupTime,
      pickupTimeLabel: Number.isNaN(pickup.getTime()) ? ride.pickupTime : formatWhen(pickup, timeZone),
      date: Number.isNaN(pickup.getTime()) ? "" : formatCivilDate(pickup, timeZone),
      time: Number.isNaN(pickup.getTime()) ? "" : formatClock(pickup, timeZone),
      tripMinutes: ride.tripMinutes,
      blockStart: ride.blockStart,
      blockEnd: ride.blockEnd,
      blockStartLabel: blockStart && !Number.isNaN(blockStart.getTime()) ? formatWhen(blockStart, timeZone) : null,
      blockEndLabel: blockEnd && !Number.isNaN(blockEnd.getTime()) ? formatWhen(blockEnd, timeZone) : null,
      passengers: ride.passengers,
      luggage: ride.luggage,
      specialRequests: ride.specialRequests,
      scheduleBasis: ride.scheduleBasis,
      notes: ride.notes,
      createdAt: ride.createdAt,
    };
  }

  async function freshId(): Promise<string> {
    const existing = new Set((await storage.listRides()).map((ride) => ride.id));
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const id = newConfirmationCode();
      if (!existing.has(id)) return id;
    }
    throw new Error("Could not assign a confirmation code.");
  }

  async function saveBlocks(vehicleId: string, driveMinutes: BasisTracker["driveMinutes"]): Promise<void> {
    const rides = await storage.listRides();
    const mine = toScheduled(rides).filter((ride) => ride.vehicleId === vehicleId && ride.status === "confirmed");
    const updates = await recomputeBlocks(mine, options(driveMinutes));
    for (const update of updates) {
      const current = rides.find((ride) => ride.id === update.id);
      if (!current) continue;
      const blockStart = formatOffsetIso(update.blockStart, timeZone);
      const blockEnd = formatOffsetIso(update.blockEnd, timeZone);
      if (current.blockStart !== blockStart || current.blockEnd !== blockEnd) {
        await storage.updateRide(current.id, { blockStart, blockEnd });
      }
    }
  }

  async function settle(rideId: string, tracker: BasisTracker): Promise<RideRecord> {
    await storage.reload();
    const vehicles = await storage.listVehicles();
    let rides = await storage.listRides();
    const ride = rides.find((item) => item.id === rideId);
    if (!ride) throw new BookingNotFoundError();
    if (ride.status !== "confirmed") return ride;

    const decision = await assignVehicle(
      { pickup: ride.pickup, dropoff: ride.dropoff, pickupTime: new Date(ride.pickupTime) },
      toScheduled(rides),
      vehicles,
      options(tracker.driveMinutes, ride.id),
    );
    if (!decision.ok) {
      const previousVehicle = ride.vehicleId;
      const demoted = await storage.updateRide(ride.id, {
        status: "pending",
        vehicleId: null,
        blockStart: null,
        blockEnd: null,
        scheduleBasis: tracker.current(),
        notes: buildNotes({ ...ride, scheduleBasis: tracker.current() }),
      });
      if (previousVehicle) await saveBlocks(previousVehicle, tracker.driveMinutes);
      return demoted;
    }

    const updated = await storage.updateRide(ride.id, {
      status: "confirmed",
      vehicleId: decision.vehicleId,
      tripMinutes: decision.tripMinutes,
      blockStart: formatOffsetIso(decision.blockStart, timeZone),
      blockEnd: formatOffsetIso(decision.blockEnd, timeZone),
      scheduleBasis: tracker.current(),
      notes: buildNotes({ ...ride, scheduleBasis: tracker.current() }),
    });
    await saveBlocks(decision.vehicleId, tracker.driveMinutes);
    rides = await storage.listRides();
    return rides.find((item) => item.id === updated.id) ?? updated;
  }

  async function safeNotify(fn: () => Promise<void>): Promise<void> {
    try {
      await fn();
    } catch (error) {
      console.error("[woods-hole-rides] notification failed", error);
    }
  }

  function suggestionPayload(times: Date[]) {
    return times.map((time) => ({
      pickupTime: formatOffsetIso(time, timeZone),
      label: formatWhen(time, timeZone),
    }));
  }

  return {
    async create(raw: unknown): Promise<BookingResult> {
      const validated = validateBooking(raw, now(), config);
      const tracker = trackBasis(deps.resolveDrive);
      const outcome = await storage.withLock(async () => {
        const vehicles = await storage.listVehicles();
        const rides = await storage.listRides();
        const decision = await assignVehicle(
          { pickup: validated.pickup, dropoff: validated.dropoff, pickupTime: validated.pickupTime },
          toScheduled(rides),
          vehicles,
          options(tracker.driveMinutes),
        );
        const id = await freshId();
        const createdAt = formatOffsetIso(now(), timeZone);
        const basis = tracker.current();
        const draft: RideRecord = {
          id,
          vehicleId: decision.ok ? decision.vehicleId : null,
          customerName: validated.customerName,
          phone: validated.phone,
          email: validated.email,
          pickup: validated.pickup,
          dropoff: validated.dropoff,
          pickupTime: formatOffsetIso(validated.pickupTime, timeZone),
          tripMinutes: decision.ok ? decision.tripMinutes : decision.tripMinutes,
          blockStart: decision.ok ? formatOffsetIso(decision.blockStart, timeZone) : null,
          blockEnd: decision.ok ? formatOffsetIso(decision.blockEnd, timeZone) : null,
          status: decision.ok ? "confirmed" : "pending",
          passengers: validated.passengers,
          luggage: validated.luggage,
          specialRequests: validated.specialRequests,
          scheduleBasis: basis,
          notes: "",
          createdAt,
        };
        draft.notes = buildNotes(draft);
        await storage.insertRide(draft);
        if (decision.ok && draft.vehicleId) await saveBlocks(draft.vehicleId, tracker.driveMinutes);

        let finalRide = decision.ok ? await settle(draft.id, tracker) : ((await storage.getRide(draft.id)) ?? draft);
        let suggestions: Array<{ pickupTime: string; label: string }> = [];
        if (finalRide.status !== "confirmed") {
          if (finalRide.status !== "pending") {
            finalRide = await storage.updateRide(finalRide.id, {
              status: "pending",
              vehicleId: null,
              blockStart: null,
              blockEnd: null,
            });
          }
          const open = await suggestPickupTimes(
            { pickup: validated.pickup, dropoff: validated.dropoff, pickupTime: validated.pickupTime },
            toScheduled(await storage.listRides()),
            vehicles,
            {
              ...options(tracker.driveMinutes),
              stepMinutes: config.scheduling.suggestionStepMinutes,
              windowMinutes: config.scheduling.suggestionWindowMinutes,
              maxSuggestions: config.scheduling.maxSuggestions,
              now: now(),
            },
          );
          suggestions = suggestionPayload(open);
          if (!decision.ok) {
            console.info(
              `[woods-hole-rides] ${id} pending (${decision.reason})`,
              decision.attempts.map((attempt) => `${attempt.vehicleId}: ${attempt.reason}`).join("; "),
            );
          }
        }
        return { ride: finalRide, suggestions, vehicles };
      });

      if (outcome.ride.status === "confirmed") {
        await safeNotify(() => notify.customerConfirmed(outcome.ride));
        await safeNotify(() => notify.ownerAlert(outcome.ride, "confirmed"));
        return {
          status: "confirmed",
          message: CONFIRMED_CUSTOMER_MESSAGE,
          confirmationCode: outcome.ride.id,
          suggestions: [],
          ride: toPublic(outcome.ride, outcome.vehicles),
          scheduleBasis: outcome.ride.scheduleBasis,
        };
      }

      await safeNotify(() =>
        notify.customerPending(
          outcome.ride,
          outcome.suggestions.map((item) => item.label),
        ),
      );
      await safeNotify(() => notify.ownerAlert(outcome.ride, "pending"));
      return {
        status: "pending",
        message: PENDING_CUSTOMER_MESSAGE,
        confirmationCode: outcome.ride.id,
        suggestions: outcome.suggestions,
        ride: toPublic(outcome.ride, outcome.vehicles),
        scheduleBasis: outcome.ride.scheduleBasis,
      };
    },

    async getByCode(code: string): Promise<PublicRide | null> {
      const ride = await storage.getRide(code);
      if (!ride) return null;
      const vehicles = await storage.listVehicles();
      return toPublic(ride, vehicles);
    },

    async scheduleForDate(date: string): Promise<ScheduleView> {
      if (!zonedTimeToUtc(date, "12:00", timeZone)) {
        throw new BookingValidationError("Enter a real date.", { date: "Enter a real date." });
      }
      const tracker = trackBasis(deps.resolveDrive);
      return storage.withLock(async () => {
        const vehicles = await storage.listVehicles();
        const rides = await storage.listRides();
        const conflicts = await detectConflicts(toScheduled(rides), vehicles, options(tracker.driveMinutes));
        const knownIds = new Set(vehicles.map((vehicle) => vehicle.id));
        const columns: VehicleInfo[] = vehicles.map((vehicle) => ({ ...vehicle }));
        for (const ride of rides) {
          if (ride.vehicleId && !knownIds.has(ride.vehicleId)) {
            knownIds.add(ride.vehicleId);
            columns.push({ id: ride.vehicleId, name: ride.vehicleId, active: false });
          }
        }
        return {
          date,
          timeZone,
          bufferMinutes: config.scheduling.bufferMinutes,
          vehicles: columns.map((vehicle) => ({
            id: vehicle.id,
            name: vehicle.name,
            active: vehicle.active,
            rides: rides
              .filter(
                (ride) =>
                  ride.vehicleId === vehicle.id &&
                  ride.status === "confirmed" &&
                  overlapsDay(ride, date, timeZone),
              )
              .sort((a, b) => a.pickupTime.localeCompare(b.pickupTime))
              .map((ride) => toAdmin(ride, columns)),
            conflicts: conflicts
              .filter((conflict) => conflict.vehicleId === vehicle.id)
              .map(({ rideId, otherRideId, detail }) => ({ rideId, otherRideId, detail })),
          })),
          pending: rides
            .filter((ride) => ride.status === "pending")
            .sort((a, b) => a.pickupTime.localeCompare(b.pickupTime))
            .map((ride) => toAdmin(ride, columns)),
        };
      });
    },

    async confirm(id: string): Promise<AdminActionResult> {
      const existing = await storage.getRide(id);
      if (!existing) throw new BookingNotFoundError();
      const pickup = new Date(existing.pickupTime);
      if (Number.isNaN(pickup.getTime())) {
        throw new BookingValidationError("This request has an unusable time.", { time: "Unusable time." });
      }
      return this.reschedule(id, formatCivilDate(pickup, timeZone), formatClock(pickup, timeZone));
    },

    async reschedule(id: string, date: string, time: string): Promise<AdminActionResult> {
      const snapshot = await storage.getRide(id);
      if (!snapshot) throw new BookingNotFoundError();
      const validated: ValidatedBooking = validateBooking(
        {
          customerName: snapshot.customerName,
          phone: snapshot.phone,
          email: snapshot.email,
          pickup: snapshot.pickup,
          dropoff: snapshot.dropoff,
          date,
          time,
          passengers: snapshot.passengers,
          luggage: snapshot.luggage,
          specialRequests: snapshot.specialRequests,
        },
        now(),
        config,
      );
      const tracker = trackBasis(deps.resolveDrive);
      const outcome = await storage.withLock(async () => {
        const vehicles = await storage.listVehicles();
        const rides = await storage.listRides();
        const ride = rides.find((item) => item.id === id);
        if (!ride) throw new BookingNotFoundError();
        const decision = await assignVehicle(
          { pickup: ride.pickup, dropoff: ride.dropoff, pickupTime: validated.pickupTime },
          toScheduled(rides),
          vehicles,
          options(tracker.driveMinutes, ride.id),
        );
        if (!decision.ok) {
          const unchanged = "That time doesn't fit this vehicle schedule. Nothing was changed.";
          return { ok: false as const, message: unchanged, ride, vehicles };
        }
        const previousVehicle = ride.vehicleId;
        const basis = tracker.current();
        const updated = await storage.updateRide(ride.id, {
          status: "confirmed",
          vehicleId: decision.vehicleId,
          pickupTime: formatOffsetIso(validated.pickupTime, timeZone),
          tripMinutes: decision.tripMinutes,
          blockStart: formatOffsetIso(decision.blockStart, timeZone),
          blockEnd: formatOffsetIso(decision.blockEnd, timeZone),
          scheduleBasis: basis,
          notes: buildNotes({ ...ride, scheduleBasis: basis }),
        });
        await saveBlocks(decision.vehicleId, tracker.driveMinutes);
        if (previousVehicle && previousVehicle !== decision.vehicleId) {
          await saveBlocks(previousVehicle, tracker.driveMinutes);
        }
        const settled = await settle(updated.id, tracker);
        if (settled.status !== "confirmed") {
          return {
            ok: false as const,
            message: "That time was taken while it was being saved. The request is still pending.",
            ride: settled,
            vehicles,
          };
        }
        return {
          ok: true as const,
          message: `Confirmed for ${formatWhen(validated.pickupTime, timeZone)}.`,
          ride: settled,
          vehicles,
        };
      });

      if (outcome.ok) {
        await safeNotify(() => notify.customerConfirmed(outcome.ride));
        await safeNotify(() => notify.ownerAlert(outcome.ride, "rescheduled"));
      }
      return { ok: outcome.ok, message: outcome.message, ride: toAdmin(outcome.ride, outcome.vehicles) };
    },

    async cancel(id: string): Promise<AdminActionResult> {
      const tracker = trackBasis(deps.resolveDrive);
      const outcome = await storage.withLock(async () => {
        const vehicles = await storage.listVehicles();
        const ride = await storage.getRide(id);
        if (!ride) throw new BookingNotFoundError();
        if (ride.status === "canceled") return { ride, vehicles };
        const previousVehicle = ride.vehicleId;
        const updated = await storage.updateRide(id, {
          status: "canceled",
          vehicleId: null,
          blockStart: null,
          blockEnd: null,
        });
        if (previousVehicle) await saveBlocks(previousVehicle, tracker.driveMinutes);
        return { ride: updated, vehicles };
      });
      await safeNotify(() => notify.customerCanceled(outcome.ride));
      await safeNotify(() => notify.ownerAlert(outcome.ride, "canceled"));
      return { ok: true, message: "Ride canceled.", ride: toAdmin(outcome.ride, outcome.vehicles) };
    },
  };
}

export type BookingService = ReturnType<typeof createBookingService>;

function overlapsDay(ride: RideRecord, date: string, zone: string): boolean {
  const pickup = new Date(ride.pickupTime);
  if (!Number.isNaN(pickup.getTime()) && formatCivilDate(pickup, zone) === date) return true;
  if (!ride.blockStart || !ride.blockEnd) return false;
  const start = new Date(ride.blockStart);
  const end = new Date(ride.blockEnd);
  const dayStart = zonedTimeToUtc(date, "00:00", zone);
  const dayEnd = zonedTimeToUtc(addDaysCivil(date, 1), "00:00", zone);
  if (!dayStart || !dayEnd || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return false;
  return start < dayEnd && end > dayStart;
}

const serviceGlobal = globalThis as unknown as { __woodsHoleRidesService?: BookingService };

export function getBookingService(): BookingService {
  if (!serviceGlobal.__woodsHoleRidesService) {
    // Imported lazily at call time so tests that construct their own service
    // do not need Maps or Sheets credentials.
    serviceGlobal.__woodsHoleRidesService = createBookingService({
      storage: getStorage(),
      resolveDrive: async (from, to) => {
        const { resolveDriveMinutes } = await import("@/lib/driveTime");
        return resolveDriveMinutes(from, to);
      },
    });
  }
  return serviceGlobal.__woodsHoleRidesService;
}
