import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { GoogleSheetsStorage } from "@/lib/storage/googleSheets";
import { FileStorage } from "@/lib/storage/file";
import { NEEDS_HEADERS, RIDE_HEADERS, VEHICLE_HEADERS } from "@/lib/storage/sheetSchema";
import type { SheetsClient } from "@/lib/storage/sheetsClient";
import type { RideRecord } from "@/lib/storage/types";

class MemorySheetsClient implements SheetsClient {
  readonly sheets = new Map<string, string[][]>();

  async getSheetTitles(): Promise<string[]> {
    return [...this.sheets.keys()];
  }

  async addSheet(title: string): Promise<void> {
    if (this.sheets.has(title)) throw new Error(`A sheet with the name "${title}" already exists.`);
    this.sheets.set(title, []);
  }

  async readRows(sheet: string): Promise<string[][]> {
    return (this.sheets.get(sheet) ?? []).map((row) => [...row]);
  }

  async writeRows(sheet: string, rows: string[][]): Promise<void> {
    this.sheets.set(sheet, rows.map((row) => [...row]));
  }

  async appendRows(sheet: string, rows: string[][]): Promise<void> {
    const existing = this.sheets.get(sheet) ?? [];
    this.sheets.set(sheet, [...existing, ...rows.map((row) => [...row])]);
  }

  async updateRow(sheet: string, sheetRowNumber: number, row: string[]): Promise<void> {
    const existing = this.sheets.get(sheet) ?? [];
    const index = sheetRowNumber - 1;
    if (index < 0 || index >= existing.length) throw new Error(`Missing row ${sheetRowNumber} on ${sheet}.`);
    existing[index] = [...row];
    this.sheets.set(sheet, existing);
  }
}

function ride(overrides: Partial<RideRecord> = {}): RideRecord {
  return {
    id: "WHR-SHEET1",
    vehicleId: null,
    customerName: "Avery Cole",
    phone: "508-555-0100",
    email: "avery@example.com",
    pickup: "12 Main Street, Falmouth, MA",
    dropoff: "Logan Airport, Boston, MA",
    pickupTime: "2026-06-06T08:00:00-04:00",
    tripMinutes: 75,
    blockStart: null,
    blockEnd: null,
    status: "pending",
    notes: "Passengers: 2\nLuggage: 1 bag\nSpecial requests: Meeting the boat\nSchedule basis: estimate",
    passengers: 2,
    luggage: "1 bag",
    specialRequests: "Meeting the boat",
    scheduleBasis: "estimate",
    createdAt: "2026-06-01T11:00:00-04:00",
    ...overrides,
  };
}

describe("Google Sheets adapter", () => {
  it("round-trips rides onto Rides, Needs Scheduling, and Vehicles", async () => {
    const client = new MemorySheetsClient();
    const storage = new GoogleSheetsStorage(
      client,
      [
        { id: "vehicle-1", name: "Vehicle 1", active: true },
        { id: "vehicle-2", name: "Vehicle 2", active: true },
      ],
      "Falmouth, MA",
    );

    await storage.insertRide(ride());
    expect(await client.readRows("Rides")).toEqual([[...RIDE_HEADERS], expect.any(Array)]);
    const rideRow = (await client.readRows("Rides"))[1] ?? [];
    expect(rideRow[0]).toBe("WHR-SHEET1");
    expect(rideRow[1]).toBe("");
    expect(rideRow[11]).toBe("pending");
    expect(rideRow[7]).toBe("2026-06-06T08:00:00-04:00");

    const needs = await client.readRows("Needs Scheduling");
    expect(needs[0]).toEqual([...NEEDS_HEADERS]);
    expect(needs[1]?.[0]).toBe("WHR-SHEET1");
    expect(needs[1]?.[7]).toBe("2");

    const vehicles = await client.readRows("Vehicles");
    expect(vehicles[0]).toEqual([...VEHICLE_HEADERS]);
    expect(vehicles.map((row) => row[0])).toEqual(["id", "vehicle-1", "vehicle-2"]);

    const loaded = await storage.listRides();
    expect(loaded).toHaveLength(1);
    expect(loaded[0]?.customerName).toBe("Avery Cole");
    expect(loaded[0]?.passengers).toBe(2);
    expect(loaded[0]?.luggage).toBe("1 bag");
    expect(loaded[0]?.specialRequests).toBe("Meeting the boat");

    await storage.updateRide("WHR-SHEET1", {
      status: "confirmed",
      vehicleId: "vehicle-2",
      blockStart: "2026-06-06T07:45:00-04:00",
      blockEnd: "2026-06-06T10:30:00-04:00",
    });
    const after = await storage.getRide("WHR-SHEET1");
    expect(after?.status).toBe("confirmed");
    expect(after?.vehicleId).toBe("vehicle-2");
    expect(await client.readRows("Needs Scheduling")).toEqual([[...NEEDS_HEADERS]]);
    const updatedRow = (await client.readRows("Rides"))[1] ?? [];
    expect(updatedRow[1]).toBe("vehicle-2");
    expect(updatedRow[9]).toBe("2026-06-06T07:45:00-04:00");
  });
});

describe("file adapter", () => {
  const directories: string[] = [];

  afterEach(async () => {
    await Promise.all(directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })));
  });

  it("persists rides so a second process can read them", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "whr-"));
    directories.push(directory);
    const filePath = path.join(directory, "schedule.json");
    const vehicles = [{ id: "vehicle-1", name: "Vehicle 1", active: true }];
    const first = new FileStorage(filePath, vehicles);
    await first.insertRide(ride({ status: "confirmed", vehicleId: "vehicle-1" }));

    const second = new FileStorage(filePath, vehicles);
    const rides = await second.listRides();
    expect(rides).toHaveLength(1);
    expect(rides[0]?.id).toBe("WHR-SHEET1");
    expect(rides[0]?.status).toBe("confirmed");
  });
});
