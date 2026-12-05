import { mkdir, open, readFile, rename, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { Mutex } from "@/lib/mutex";
import { ScheduleBusyError, type RideRecord, type StorageAdapter, type VehicleRecord } from "@/lib/storage/types";

/**
 * JSON file for local development. An exclusive lock file plus an in-process
 * mutex keeps overlapping requests from confirming the same opening.
 * Do not use this adapter on Vercel; serverless instances do not share a disk.
 */
export class FileStorage implements StorageAdapter {
  private rides: RideRecord[] = [];
  private readonly mutex = new Mutex();
  private depth = 0;
  private lockHandle: Awaited<ReturnType<typeof open>> | null = null;

  constructor(
    private readonly filePath: string,
    private readonly vehicles: VehicleRecord[],
  ) {}

  private get lockPath(): string {
    return `${this.filePath}.lock`;
  }

  async withLock<T>(fn: () => Promise<T>): Promise<T> {
    return this.mutex.run(async () => {
      await this.acquireFileLock();
      try {
        await this.loadFromDisk();
        this.depth += 1;
        try {
          const result = await fn();
          await this.saveToDisk();
          return result;
        } finally {
          this.depth -= 1;
        }
      } finally {
        await this.releaseFileLock();
      }
    });
  }

  async reload(): Promise<void> {
    if (this.depth === 0) {
      await this.withLock(async () => undefined);
      return;
    }
    await this.saveToDisk();
    await this.loadFromDisk();
  }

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
    if (this.rides.some((item) => item.id === ride.id)) throw new Error(`Ride ${ride.id} already exists.`);
    const stored = structuredClone(ride);
    this.rides.push(stored);
    return structuredClone(stored);
  }

  async updateRide(id: string, patch: Partial<RideRecord>): Promise<RideRecord> {
    if (this.depth === 0) return this.withLock(() => this.updateRide(id, patch));
    const index = this.rides.findIndex((item) => item.id === id);
    if (index < 0) throw new Error(`Ride ${id} was not found.`);
    const current = this.rides[index]!;
    const updated: RideRecord = { ...current, ...patch, id: current.id, createdAt: current.createdAt };
    this.rides[index] = updated;
    return structuredClone(updated);
  }

  private async loadFromDisk(): Promise<void> {
    try {
      const raw = await readFile(this.filePath, "utf8");
      const parsed = JSON.parse(raw) as { rides?: RideRecord[] };
      this.rides = Array.isArray(parsed.rides) ? parsed.rides.map((ride) => structuredClone(ride)) : [];
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        this.rides = [];
        return;
      }
      throw error;
    }
  }

  private async saveToDisk(): Promise<void> {
    await mkdir(path.dirname(this.filePath), { recursive: true });
    const temporary = `${this.filePath}.${process.pid}.tmp`;
    await writeFile(temporary, JSON.stringify({ rides: this.rides }, null, 2));
    await rename(temporary, this.filePath);
  }

  private async acquireFileLock(): Promise<void> {
    const started = Date.now();
    await mkdir(path.dirname(this.filePath), { recursive: true });
    while (Date.now() - started < 8000) {
      try {
        this.lockHandle = await open(this.lockPath, "wx");
        await this.lockHandle.writeFile(String(process.pid));
        return;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
        try {
          const info = await stat(this.lockPath);
          if (Date.now() - info.mtimeMs > 30_000) await unlink(this.lockPath);
        } catch {
          // Another process took or removed the stale lock.
        }
        await new Promise((resolve) => setTimeout(resolve, 40));
      }
    }
    throw new ScheduleBusyError();
  }

  private async releaseFileLock(): Promise<void> {
    try {
      await this.lockHandle?.close();
    } finally {
      this.lockHandle = null;
      await unlink(this.lockPath).catch(() => undefined);
    }
  }
}
