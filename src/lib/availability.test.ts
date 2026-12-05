import { describe, expect, it } from "vitest";
import { siteConfig } from "@/config/site";
import { assignVehicle, detectConflicts, type ScheduledRide, type VehicleInfo } from "@/lib/availability";
import { createBookingService } from "@/lib/booking";
import { estimateDriveMinutes, type DriveTimeFn } from "@/lib/driveTime";
import { PENDING_CUSTOMER_MESSAGE } from "@/lib/messages";
import type { NotificationHooks } from "@/lib/notifications";
import { MemoryStorage } from "@/lib/storage/memory";
import type { RideRecord, StorageAdapter } from "@/lib/storage/types";
import { formatCivilDate, formatClock, formatOffsetIso, isSaturday, zonedTimeToUtc } from "@/lib/time";
import { BookingValidationError } from "@/lib/validation";

const TZ = siteConfig.scheduling.timeZone;

const oneVehicle: VehicleInfo[] = [{ id: "vehicle-1", name: "Vehicle 1", active: true }];
const twoVehicles: VehicleInfo[] = [
  ...oneVehicle,
  { id: "vehicle-2", name: "Vehicle 2", active: true },
];

const resolveDrive: DriveTimeFn = async (from, to) => estimateDriveMinutes(from, to);

function at(date: string, time: string): string {
  const instant = zonedTimeToUtc(date, time, TZ);
  if (!instant) throw new Error(`Unusable civil time ${date} ${time}`);
  return formatOffsetIso(instant, TZ);
}

function request(overrides: Record<string, unknown> = {}) {
  return {
    customerName: "Avery Cole",
    phone: "508-555-0100",
    email: "avery@example.com",
    pickup: "12 Main Street, Falmouth, MA",
    dropoff: "48 Scranton Avenue, Falmouth, MA",
    date: "2026-06-06",
    time: "08:00",
    passengers: 2,
    luggage: "1 bag",
    specialRequests: "Meeting the boat",
    ...overrides,
  };
}

function service(storage: StorageAdapter, now = new Date("2026-06-01T15:00:00.000Z")) {
  const events: string[] = [];
  const notify: NotificationHooks = {
    async customerConfirmed(ride) {
      events.push(`confirmed:${ride.id}`);
    },
    async customerPending(ride) {
      events.push(`pending:${ride.id}`);
    },
    async customerCanceled(ride) {
      events.push(`canceled:${ride.id}`);
    },
    async ownerAlert(ride, kind) {
      events.push(`owner:${kind}:${ride.id}`);
    },
  };
  return {
    events,
    booking: createBookingService({
      storage,
      resolveDrive,
      notify,
      now: () => now,
    }),
  };
}

async function bookNine(storage: StorageAdapter) {
  const { booking } = service(storage);
  return booking.create(
    request({
      time: "09:00",
      pickup: "Falmouth Village, Falmouth, MA",
      dropoff: "East Falmouth, MA",
      customerName: "Blair North",
      email: "blair@example.com",
    }),
  );
}

describe("drive-time assumptions for the scheduling examples", () => {
  it("treats a Falmouth-to-Falmouth trip as 15 minutes", () => {
    expect(estimateDriveMinutes("12 Main Street, Falmouth, MA", "48 Scranton Avenue, Falmouth, MA").minutes).toBe(
      15,
    );
    expect(estimateDriveMinutes("Falmouth, MA", "Falmouth, MA").minutes).toBe(15);
    expect(siteConfig.scheduling.bufferMinutes).toBe(15);
  });

  it("estimates Falmouth to Boston/Logan at about 60–75 minutes", () => {
    const toLogan = estimateDriveMinutes("Falmouth, MA", "Logan Airport, Boston, MA").minutes;
    const toBoston = estimateDriveMinutes("Falmouth, MA", "Boston, MA").minutes;
    expect(toLogan).toBeGreaterThanOrEqual(60);
    expect(toLogan).toBeLessThanOrEqual(75);
    expect(toBoston).toBe(toLogan);
  });

  it("matches Woods Hole before a Falmouth suffix, and uses a long default for unknown towns", () => {
    expect(estimateDriveMinutes("Steamship Authority, Woods Hole, Falmouth, MA", "Falmouth, MA").fromZone).toBe(
      "woodsHole",
    );
    expect(estimateDriveMinutes("1 Main Street, Provincetown, MA", "Falmouth, MA").minutes).toBe(
      siteConfig.scheduling.unknownDriveMinutes,
    );
  });
});

describe("availability examples", () => {
  it("(a) accepts an 8:00 Falmouth ride ahead of an existing 9:00 Falmouth ride", async () => {
    expect(isSaturday("2026-06-06", TZ)).toBe(true);
    const storage = new MemoryStorage(oneVehicle);
    await bookNine(storage);
    const { booking, events } = service(storage);
    const result = await booking.create(request());

    expect(result.status).toBe("confirmed");
    expect(result.suggestions).toEqual([]);
    expect(events.some((event) => event.startsWith("confirmed:"))).toBe(true);

    const rides = await storage.listRides();
    const eight = rides.find((ride) => ride.customerName === "Avery Cole");
    expect(eight?.vehicleId).toBe("vehicle-1");
    expect(eight?.status).toBe("confirmed");
    expect(eight?.tripMinutes).toBe(15);
    // 15 minutes from the Falmouth base, the 15-minute trip, 15 minutes back, and the buffer.
    expect(eight?.blockStart).toBe(at("2026-06-06", "07:45"));
    expect(eight?.blockEnd).toBe(at("2026-06-06", "08:45"));
    expect(eight?.notes).toContain("Passengers: 2");
    expect(eight?.notes).toContain("Luggage: 1 bag");

    const view = await booking.scheduleForDate("2026-06-06");
    expect(view.vehicles[0]?.conflicts).toEqual([]);
    expect(view.vehicles[0]?.rides).toHaveLength(2);
  });

  it("(b) rejects an 8:00 Falmouth-to-Boston ride when a 9:00 Falmouth ride is booked", async () => {
    const storage = new MemoryStorage(oneVehicle);
    await bookNine(storage);
    const { booking, events } = service(storage);
    const result = await booking.create(
      request({
        dropoff: "Logan Airport, Boston, MA",
        time: "08:00",
      }),
    );

    expect(result.status).toBe("pending");
    expect(result.message).toBe(PENDING_CUSTOMER_MESSAGE);
    expect(result.ride.vehicleName).toBeNull();
    expect(result.suggestions.length).toBeGreaterThan(0);
    expect(events.some((event) => event.startsWith("pending:"))).toBe(true);
    expect(events.some((event) => event.startsWith("owner:pending:"))).toBe(true);

    const rides = await storage.listRides();
    expect(rides.filter((ride) => ride.status === "confirmed")).toHaveLength(1);
    const pending = rides.find((ride) => ride.status === "pending");
    expect(pending?.vehicleId).toBeNull();
    expect(pending?.blockStart).toBeNull();

    const vehicles = await storage.listVehicles();
    const scheduled: ScheduledRide[] = rides.flatMap((ride) => {
      if (ride.tripMinutes == null || !ride.vehicleId) return [];
      return [
        {
          id: ride.id,
          vehicleId: ride.vehicleId,
          pickup: ride.pickup,
          dropoff: ride.dropoff,
          pickupTime: new Date(ride.pickupTime),
          tripMinutes: ride.tripMinutes,
          status: ride.status,
        },
      ];
    });
    for (const suggestion of result.suggestions) {
      const decision = await assignVehicle(
        {
          pickup: "12 Main Street, Falmouth, MA",
          dropoff: "Logan Airport, Boston, MA",
          pickupTime: new Date(suggestion.pickupTime),
        },
        scheduled,
        vehicles,
        {
          bufferMinutes: 15,
          baseAddress: siteConfig.scheduling.baseAddress,
          driveMinutes: async (from, to) => estimateDriveMinutes(from, to).minutes,
        },
      );
      expect(decision.ok).toBe(true);
    }
  });

  it("(c) books example (b) on vehicle 2 when a second vehicle is in the fleet", async () => {
    const storage = new MemoryStorage(twoVehicles);
    await bookNine(storage);
    const { booking } = service(storage);
    const result = await booking.create(
      request({
        dropoff: "Logan Airport, Boston, MA",
        time: "08:00",
      }),
    );

    expect(result.status).toBe("confirmed");
    expect(result.ride.vehicleName).toBe("Vehicle 2");
    const rides = await storage.listRides();
    const boston = rides.find((ride) => ride.dropoff.includes("Logan"));
    const local = rides.find((ride) => ride.customerName === "Blair North");
    expect(boston?.vehicleId).toBe("vehicle-2");
    expect(boston?.status).toBe("confirmed");
    expect(local?.vehicleId).toBe("vehicle-1");
  });
});

describe("availability edge cases", () => {
  it("accepts a back-to-back ride that lands exactly on the next pickup and rejects one minute later", async () => {
    const early = new MemoryStorage(oneVehicle);
    await bookNine(early);
    const accepted = await service(early).booking.create(request({ time: "08:15" }));
    expect(accepted.status).toBe("confirmed");
    const acceptedRide = (await early.listRides()).find((ride) => ride.pickupTime === at("2026-06-06", "08:15"));
    expect(acceptedRide?.blockEnd).toBe(at("2026-06-06", "09:00"));

    const late = new MemoryStorage(oneVehicle);
    await bookNine(late);
    const rejected = await service(late).booking.create(request({ time: "08:16" }));
    expect(rejected.status).toBe("pending");
    expect(rejected.message).toBe(PENDING_CUSTOMER_MESSAGE);
  });

  it("keeps rides near midnight on the correct side of the buffer", async () => {
    const storage = new MemoryStorage(oneVehicle);
    const { booking } = service(storage);
    const night = await booking.create(
      request({
        date: "2026-06-06",
        time: "23:30",
        pickup: "Falmouth, MA",
        dropoff: "Falmouth, MA",
      }),
    );
    expect(night.status).toBe("confirmed");

    const tooSoon = await booking.create(
      request({
        date: "2026-06-07",
        time: "00:10",
        pickup: "Woods Hole, Falmouth, MA",
        dropoff: "Falmouth, MA",
        customerName: "Casey Late",
        email: "casey@example.com",
      }),
    );
    expect(tooSoon.status).toBe("pending");

    const onTime = await booking.create(
      request({
        date: "2026-06-07",
        time: "00:15",
        pickup: "Falmouth, MA",
        dropoff: "Falmouth, MA",
        customerName: "Devon On Time",
        email: "devon@example.com",
      }),
    );
    expect(onTime.status).toBe("confirmed");
    const rides = await storage.listRides();
    expect(rides.filter((ride) => ride.status === "confirmed")).toHaveLength(2);
  });

  it("rejects invalid times before they touch the schedule", async () => {
    const storage = new MemoryStorage(oneVehicle);
    const { booking } = service(storage);
    const cases: Array<{ body: Record<string, unknown>; match: RegExp }> = [
      { body: request({ date: "2026-02-31", time: "08:00" }), match: /real date/i },
      { body: request({ date: "2026-06-06", time: "25:99" }), match: /valid time/i },
      { body: request({ date: "2026-06-01", time: "08:00" }), match: /future/i },
      { body: request({ date: "2026-03-08", time: "02:30" }), match: /daylight saving/i },
      { body: request({ customerName: " " }), match: /name/i },
      { body: request({ passengers: 0 }), match: /party size/i },
    ];
    for (const entry of cases) {
      await expect(booking.create(entry.body)).rejects.toBeInstanceOf(BookingValidationError);
      try {
        await booking.create(entry.body);
      } catch (error) {
        expect(error).toBeInstanceOf(BookingValidationError);
        expect((error as BookingValidationError).message).toMatch(/check the form/i);
        expect(Object.values((error as BookingValidationError).fieldErrors).join(" ")).toMatch(entry.match);
      }
    }
    expect(await storage.listRides()).toEqual([]);
  });

  it("rejects an unusable Date inside the engine", async () => {
    const decision = await assignVehicle(
      { pickup: "Falmouth, MA", dropoff: "Falmouth, MA", pickupTime: new Date("not-a-date") },
      [],
      oneVehicle,
      {
        bufferMinutes: 15,
        baseAddress: "Falmouth, MA",
        driveMinutes: async () => 15,
      },
    );
    expect(decision.ok).toBe(false);
    if (!decision.ok) expect(decision.reason).toBe("invalid-time");
  });

  it("confirms a solo Boston trip, including the drive back to the Falmouth base", async () => {
    const storage = new MemoryStorage(oneVehicle);
    const result = await service(storage).booking.create(
      request({ dropoff: "Logan Airport, Boston, MA", time: "08:00" }),
    );
    expect(result.status).toBe("confirmed");
    const ride = (await storage.listRides())[0];
    expect(ride?.blockStart).toBe(at("2026-06-06", "07:45"));
    // 75-minute trip, 75 minutes back to the Falmouth base, plus the 15-minute buffer.
    expect(ride?.blockEnd).toBe(at("2026-06-06", "10:45"));
  });

  it("ignores pending and canceled rides when looking for a free car", async () => {
    const storage = new MemoryStorage(oneVehicle);
    const pending: RideRecord = {
      id: "WHR-PENDING",
      vehicleId: null,
      customerName: "Pat Pending",
      phone: "508-555-0199",
      email: "pat@example.com",
      pickup: "Falmouth, MA",
      dropoff: "Logan Airport, Boston, MA",
      pickupTime: at("2026-06-06", "08:00"),
      tripMinutes: 75,
      blockStart: null,
      blockEnd: null,
      status: "pending",
      notes: "Passengers: 1\nLuggage: none given",
      passengers: 1,
      luggage: "",
      specialRequests: "",
      scheduleBasis: "estimate",
      createdAt: at("2026-06-01", "12:00"),
    };
    await storage.insertRide(pending);
    const result = await service(storage).booking.create(request({ time: "08:00" }));
    expect(result.status).toBe("confirmed");

    const canceled = await service(storage).booking.cancel(result.confirmationCode);
    expect(canceled.ride.status).toBe("canceled");
    const again = await service(storage).booking.create(
      request({ time: "08:00", customerName: "Reese Next", email: "reese@example.com" }),
    );
    expect(again.status).toBe("confirmed");
  });

  it("prefers the first free vehicle and skips inactive ones", async () => {
    const storage = new MemoryStorage([
      { id: "vehicle-1", name: "Vehicle 1", active: false },
      { id: "vehicle-2", name: "Vehicle 2", active: true },
    ]);
    const result = await service(storage).booking.create(request());
    expect(result.ride.vehicleName).toBe("Vehicle 2");

    const none = new MemoryStorage([{ id: "vehicle-1", name: "Vehicle 1", active: false }]);
    const pending = await service(none).booking.create(request());
    expect(pending.status).toBe("pending");
  });

  it("lets the owner move a pending request onto an open time and leave a bad time untouched", async () => {
    const storage = new MemoryStorage(oneVehicle);
    await bookNine(storage);
    const { booking } = service(storage);
    const pending = await booking.create(request({ dropoff: "Logan Airport, Boston, MA" }));
    expect(pending.status).toBe("pending");

    const still = await booking.reschedule(pending.confirmationCode, "2026-06-06", "08:05");
    expect(still.ok).toBe(false);
    expect(still.ride.status).toBe("pending");
    expect(still.ride.time).toBe("08:00");

    const suggestion = pending.suggestions[0];
    expect(suggestion).toBeTruthy();
    const when = new Date(suggestion!.pickupTime);
    const moved = await booking.reschedule(
      pending.confirmationCode,
      formatCivilDate(when, TZ),
      formatClock(when, TZ),
    );
    expect(moved.ok).toBe(true);
    expect(moved.ride.status).toBe("confirmed");
    expect(moved.ride.vehicleId).toBe("vehicle-1");
  });

  it("flags a hand-built schedule that the car cannot actually drive", async () => {
    const storage = new MemoryStorage(oneVehicle);
    const base: Omit<RideRecord, "id" | "pickupTime" | "customerName"> = {
      vehicleId: "vehicle-1",
      phone: "508-555-0100",
      email: "avery@example.com",
      pickup: "Falmouth, MA",
      dropoff: "Falmouth, MA",
      tripMinutes: 15,
      blockStart: null,
      blockEnd: null,
      status: "confirmed",
      notes: "Passengers: 1\nLuggage: none given",
      passengers: 1,
      luggage: "",
      specialRequests: "",
      scheduleBasis: "estimate",
      createdAt: at("2026-06-01", "12:00"),
    };
    await storage.insertRide({ ...base, id: "WHR-EARLY1", customerName: "Early", pickupTime: at("2026-06-06", "08:00") });
    await storage.insertRide({ ...base, id: "WHR-LATE001", customerName: "Late", pickupTime: at("2026-06-06", "08:10") });
    const view = await service(storage).booking.scheduleForDate("2026-06-06");
    expect(view.vehicles[0]?.conflicts.length).toBeGreaterThan(0);

    const conflicts = await detectConflicts(
      [
        {
          id: "WHR-EARLY1",
          vehicleId: "vehicle-1",
          pickup: "Falmouth, MA",
          dropoff: "Falmouth, MA",
          pickupTime: new Date(at("2026-06-06", "08:00")),
          tripMinutes: 15,
          status: "confirmed",
        },
        {
          id: "WHR-LATE001",
          vehicleId: "vehicle-1",
          pickup: "Falmouth, MA",
          dropoff: "Falmouth, MA",
          pickupTime: new Date(at("2026-06-06", "08:10")),
          tripMinutes: 15,
          status: "confirmed",
        },
      ],
      oneVehicle,
      {
        bufferMinutes: 15,
        baseAddress: "Falmouth, MA",
        driveMinutes: async () => 15,
      },
    );
    expect(conflicts).toHaveLength(1);
  });

  it("confirms only one of two concurrent requests for the same opening", async () => {
    const storage = new MemoryStorage(oneVehicle);
    const { booking } = service(storage);
    const [first, second] = await Promise.all([
      booking.create(request({ time: "10:00", customerName: "One Rider", email: "one@example.com" })),
      booking.create(request({ time: "10:00", customerName: "Two Rider", email: "two@example.com" })),
    ]);
    const statuses = [first.status, second.status].sort();
    expect(statuses).toEqual(["confirmed", "pending"]);
    const rides = await storage.listRides();
    expect(rides.filter((ride) => ride.status === "confirmed")).toHaveLength(1);
    expect(rides.filter((ride) => ride.status === "pending")).toHaveLength(1);
  });
});
