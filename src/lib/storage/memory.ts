import { Mutex } from "@/lib/mutex";
import type { RideRecord, StorageAdapter, VehicleRecord } from "@/lib/storage/types";

export class MemoryStorage implements StorageAdapter {
  private rides: RideRecord[] = [];
  private readonly mutex = new Mutex();
  private depth = 0;

  constructor(private readonly vehicles: VehicleRecord[]) {}

  async withLock<T>(fn: () => Promise<T>): Promise<T> {
    return this.mutex.run(async () => {
      this.depth += 1;
      try {
        return await fn();
      } finally {
        this.depth -= 1;
      }
    });
  }

  async reload(): Promise<void> {}

  async listVehicles(): Promise<VehicleRecord[]> {
    return this.vehicles.map((vehicle) => ({ ...vehicle }));
  }

  async listRides(): Promise<RideRecord[]> {
    if (this.depth === 0) return this.withLock(() => this.listRides());
    return this.rides.map((ride) => structuredClone(ride));
  }

  async getRide(id: string): Promise<RideRecord | null> {
    if (this.depth === 0) return this.withLock(() => this.getRide(id));
    const ride = this.rides.find((item) => item.id === id);
    return ride ? structuredClone(ride) : null;
  }

  async insertRide(ride: RideRecord): Promise<RideRecord> {
    if (this.depth === 0) return this.withLock(() => this.insertRide(ride));
    if (this.rides.some((item) => item.id === ride.id)) {
      throw new Error(`Ride ${ride.id} already exists.`);
    }
    const stored = structuredClone(ride);
    this.rides.push(stored);
    return structuredClone(stored);
  }

  async updateRide(id: string, patch: Partial<RideRecord>): Promise<RideRecord> {
    if (this.depth === 0) return this.withLock(() => this.updateRide(id, patch));
    const index = this.rides.findIndex((item) => item.id === id);
    if (index < 0) throw new Error(`Ride ${id} was not found.`);
    const current = this.rides[index]!;
    const updated: RideRecord = {
      ...current,
      ...patch,
      id: current.id,
      createdAt: current.createdAt,
    };
    this.rides[index] = updated;
    return structuredClone(updated);
  }

  /** Test and file-load helper. Replaces the in-memory book. */
  async replaceRides(rides: RideRecord[]): Promise<void> {
    if (this.depth === 0) {
      await this.withLock(() => this.replaceRides(rides));
      return;
    }
    this.rides = rides.map((ride) => structuredClone(ride));
  }
}
