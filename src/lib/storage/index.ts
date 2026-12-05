import path from "node:path";
import { siteConfig } from "@/config/site";
import { FileStorage } from "@/lib/storage/file";
import { GoogleSheetsStorage } from "@/lib/storage/googleSheets";
import { MemoryStorage } from "@/lib/storage/memory";
import { HttpSheetsClient } from "@/lib/storage/sheetsClient";
import type { StorageAdapter } from "@/lib/storage/types";

export type StorageKind = "file" | "memory" | "sheets";

const globalStore = globalThis as unknown as { __woodsHoleRides?: { storage?: StorageAdapter } };

export function resolveStorageKind(env: NodeJS.ProcessEnv = process.env): StorageKind {
  const explicit = env.STORAGE_ADAPTER;
  if (explicit === "file" || explicit === "memory" || explicit === "sheets") return explicit;
  if (env.GOOGLE_SHEETS_SPREADSHEET_ID && env.GOOGLE_SERVICE_ACCOUNT_EMAIL && env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY) {
    return "sheets";
  }
  return "file";
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name}. See README.md and .env.example.`);
  return value;
}

export function createStorage(): StorageAdapter {
  const vehicles = siteConfig.scheduling.vehicles.map((vehicle) => ({ ...vehicle }));
  const kind = resolveStorageKind();
  if (kind === "memory") return new MemoryStorage(vehicles);
  if (kind === "sheets") {
    return new GoogleSheetsStorage(
      new HttpSheetsClient(
        requireEnv("GOOGLE_SHEETS_SPREADSHEET_ID"),
        requireEnv("GOOGLE_SERVICE_ACCOUNT_EMAIL"),
        requireEnv("GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY"),
      ),
      vehicles,
      siteConfig.scheduling.baseAddress,
    );
  }
  const filePath = process.env.SCHEDULE_FILE || path.join(process.cwd(), "data", "schedule.json");
  return new FileStorage(filePath, vehicles);
}

export function getStorage(): StorageAdapter {
  if (!globalStore.__woodsHoleRides) globalStore.__woodsHoleRides = {};
  if (!globalStore.__woodsHoleRides.storage) globalStore.__woodsHoleRides.storage = createStorage();
  return globalStore.__woodsHoleRides.storage;
}
