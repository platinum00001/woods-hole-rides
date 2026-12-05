export type RideStatus = "confirmed" | "pending" | "canceled";

export interface VehicleRecord {
  id: string;
  name: string;
  active: boolean;
}

export interface RideRecord {
  id: string;
  vehicleId: string | null;
  customerName: string;
  phone: string;
  email: string;
  pickup: string;
  dropoff: string;
  /** ISO 8601 with a numeric offset, in the business time zone. */
  pickupTime: string;
  tripMinutes: number | null;
  blockStart: string | null;
  blockEnd: string | null;
  status: RideStatus;
  notes: string;
  passengers: number;
  luggage: string;
  specialRequests: string;
  scheduleBasis: "google" | "estimate" | null;
  createdAt: string;
}

export class ScheduleBusyError extends Error {
  constructor() {
    super("The schedule is busy. Please try again in a moment.");
    this.name = "ScheduleBusyError";
  }
}

/**
 * Persistence for rides and the fleet. Adapters must make `withLock`
 * exclusive for check-then-write booking. A Postgres adapter can implement
 * the same methods with a transaction and `SELECT … FOR UPDATE`.
 */
export interface StorageAdapter {
  listVehicles(): Promise<VehicleRecord[]>;
  listRides(): Promise<RideRecord[]>;
  getRide(id: string): Promise<RideRecord | null>;
  insertRide(ride: RideRecord): Promise<RideRecord>;
  updateRide(id: string, patch: Partial<RideRecord>): Promise<RideRecord>;
  /** Re-read after a write so a concurrent insert is visible before we commit. */
  reload(): Promise<void>;
  withLock<T>(fn: () => Promise<T>): Promise<T>;
}
