import { randomUUID } from "node:crypto";
import { Mutex } from "@/lib/mutex";
import {
  NEEDS_HEADERS,
  RIDE_HEADERS,
  SHEET_TITLES,
  VEHICLE_HEADERS,
  needsRow,
  rideToRow,
  rowToRide,
} from "@/lib/storage/sheetSchema";
import type { SheetsClient } from "@/lib/storage/sheetsClient";
import { ScheduleBusyError, type RideRecord, type StorageAdapter, type VehicleRecord } from "@/lib/storage/types";

const RIDE_SHEET = "Rides";
const NEEDS_SHEET = "Needs Scheduling";
const VEHICLE_SHEET = "Vehicles";
const META_SHEET = "Meta";

/**
 * Google Sheets schedule.
 *
 * The fleet passed to the constructor (from src/config/site.ts) is the source
 * of truth and is mirrored onto the Vehicles tab. Rides live on the Rides tab.
 * Needs Scheduling is rebuilt from rides whose status is pending.
 *
 * Sheets has no transactions. This adapter holds an in-process mutex and a
 * short lease in the Meta tab, then re-reads before a confirmed ride is
 * treated as final. Two serverless instances can still race; the booking
 * service demotes a confirmation that no longer fits after that re-read.
 */
export class GoogleSheetsStorage implements StorageAdapter {
  private readonly mutex = new Mutex();
  private depth = 0;
  private cache: RideRecord[] = [];
  private rowNumbers = new Map<string, number>();
  private lockToken: string | null = null;
  private ready = false;

  constructor(
    private readonly client: SheetsClient,
    private readonly vehicles: VehicleRecord[],
    private readonly baseAddress: string,
  ) {}

  async withLock<T>(fn: () => Promise<T>): Promise<T> {
    return this.mutex.run(async () => {
      await this.ensureSheetTabs();
      await this.acquireLease();
      try {
        await this.ensureHeaders();
        await this.readCache();
        this.depth += 1;
        try {
          return await fn();
        } finally {
          await this.syncProjections();
          this.depth -= 1;
        }
      } finally {
        await this.releaseLease();
      }
    });
  }

  async reload(): Promise<void> {
    if (this.depth === 0) {
      await this.withLock(async () => undefined);
      return;
    }
    await this.readCache();
  }

  async listVehicles(): Promise<VehicleRecord[]> {
    return this.vehicles.map((vehicle) => ({ ...vehicle }));
  }

  async listRides(): Promise<RideRecord[]> {
    if (this.depth === 0) return this.withLock(() => this.listRides());
    return this.cache.map((ride) => structuredClone(ride));
  }

  async getRide(id: string): Promise<RideRecord | null> {
    if (this.depth === 0) return this.withLock(() => this.getRide(id));
    const ride = this.cache.find((item) => item.id === id);
    return ride ? structuredClone(ride) : null;
  }

  async insertRide(ride: RideRecord): Promise<RideRecord> {
    if (this.depth === 0) return this.withLock(() => this.insertRide(ride));
    if (this.cache.some((item) => item.id === ride.id)) throw new Error(`Ride ${ride.id} already exists.`);
    const stored = structuredClone(ride);
    const grid = await this.client.readRows(RIDE_SHEET);
    await this.client.appendRows(RIDE_SHEET, [rideToRow(stored)]);
    this.cache.push(stored);
    this.rowNumbers.set(stored.id, grid.length + 1);
    return structuredClone(stored);
  }

  async updateRide(id: string, patch: Partial<RideRecord>): Promise<RideRecord> {
    if (this.depth === 0) return this.withLock(() => this.updateRide(id, patch));
    const index = this.cache.findIndex((item) => item.id === id);
    if (index < 0) throw new Error(`Ride ${id} was not found.`);
    const current = this.cache[index]!;
    const updated: RideRecord = { ...current, ...patch, id: current.id, createdAt: current.createdAt };
    const rowNumber = this.rowNumbers.get(id);
    if (!rowNumber) throw new Error(`Ride ${id} has no spreadsheet row.`);
    await this.client.updateRow(RIDE_SHEET, rowNumber, rideToRow(updated));
    this.cache[index] = updated;
    return structuredClone(updated);
  }

  private async ensureSheetTabs(): Promise<void> {
    const titles = new Set(await this.client.getSheetTitles());
    for (const title of SHEET_TITLES) {
      if (titles.has(title)) continue;
      try {
        await this.client.addSheet(title);
      } catch (error) {
        const message = error instanceof Error ? error.message : "";
        if (!/already exists/i.test(message)) throw error;
      }
    }
  }

  private async ensureHeaders(): Promise<void> {
    if (this.ready) return;
    await this.ensureHeader(RIDE_SHEET, [...RIDE_HEADERS]);
    await this.ensureHeader(NEEDS_SHEET, [...NEEDS_HEADERS]);
    await this.ensureHeader(VEHICLE_SHEET, [...VEHICLE_HEADERS]);
    this.ready = true;
  }

  private async ensureHeader(sheet: string, headers: string[]): Promise<void> {
    const rows = await this.client.readRows(sheet);
    if (rows.length === 0) {
      await this.client.appendRows(sheet, [headers]);
      return;
    }
    const actual = headers.map((_, index) => rows[0]?.[index] ?? "");
    if (actual.join("|") !== headers.join("|")) {
      throw new Error(
        `The "${sheet}" tab headers do not match this app. Expected: ${headers.join(", ")}. Found: ${actual.filter(Boolean).join(", ") || "(blank)"}.`,
      );
    }
  }

  private async readCache(): Promise<void> {
    const rows = await this.client.readRows(RIDE_SHEET);
    this.cache = [];
    this.rowNumbers.clear();
    for (let index = 1; index < rows.length; index += 1) {
      const ride = rowToRide(rows[index] ?? []);
      if (!ride) continue;
      this.cache.push(ride);
      this.rowNumbers.set(ride.id, index + 1);
    }
  }

  private async syncProjections(): Promise<void> {
    const pending = this.cache.filter((ride) => ride.status === "pending");
    await this.client.writeRows(NEEDS_SHEET, [[...NEEDS_HEADERS], ...pending.map(needsRow)]);
    await this.client.writeRows(VEHICLE_SHEET, [
      [...VEHICLE_HEADERS],
      ...this.vehicles.map((vehicle) => [
        vehicle.id,
        vehicle.name,
        vehicle.active ? "TRUE" : "FALSE",
        this.baseAddress,
      ]),
    ]);
  }

  private async acquireLease(): Promise<void> {
    const token = randomUUID();
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const rows = await this.client.readRows(META_SHEET);
      const current = rows[1]?.[0] ?? "";
      const expires = Number(rows[1]?.[1] ?? 0);
      const held = Boolean(current) && Number.isFinite(expires) && expires > Date.now();
      if (!held) {
        const until = Date.now() + 60_000;
        await this.client.writeRows(META_SHEET, [
          ["token", "expires"],
          [token, String(until)],
        ]);
        const check = await this.client.readRows(META_SHEET);
        if (check[1]?.[0] === token) {
          this.lockToken = token;
          return;
        }
      }
      await new Promise((resolve) => setTimeout(resolve, 80 * (attempt + 1)));
    }
    throw new ScheduleBusyError();
  }

  private async releaseLease(): Promise<void> {
    const token = this.lockToken;
    this.lockToken = null;
    if (!token) return;
    try {
      const rows = await this.client.readRows(META_SHEET);
      if (rows[1]?.[0] === token) {
        await this.client.writeRows(META_SHEET, [
          ["token", "expires"],
          ["", "0"],
        ]);
      }
    } catch (error) {
      console.warn("[woods-hole-rides] Could not release the schedule lease.", error);
    }
  }
}
