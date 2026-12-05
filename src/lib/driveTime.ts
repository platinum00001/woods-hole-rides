import { siteConfig, type Zone } from "@/config/site";

export type DriveTimeSource = "google" | "estimate";

export interface DriveTime {
  minutes: number;
  source: DriveTimeSource;
  fromZone: Zone | "unknown";
  toZone: Zone | "unknown";
}

export type DriveTimeFn = (from: string, to: string) => Promise<DriveTime>;

const cache = new Map<string, DriveTime>();

export function clearDriveTimeCache(): void {
  cache.clear();
}

export function zoneOf(address: string, rules = siteConfig.scheduling.zoneRules): Zone | "unknown" {
  const text = address.toLowerCase();
  for (const rule of rules) {
    if (rule.pattern.test(text)) return rule.zone;
  }
  return "unknown";
}

export function estimateDriveMinutes(
  from: string,
  to: string,
  settings: {
    unknownDriveMinutes?: number;
  } = {},
): DriveTime {
  const unknown = settings.unknownDriveMinutes ?? siteConfig.scheduling.unknownDriveMinutes;
  const fromZone = zoneOf(from);
  const toZone = zoneOf(to);
  if (fromZone === "unknown" || toZone === "unknown") {
    return { minutes: unknown, source: "estimate", fromZone, toZone };
  }
  return {
    minutes: siteConfig.scheduling.driveTimeEstimates[fromZone][toZone],
    source: "estimate",
    fromZone,
    toZone,
  };
}

interface GoogleDistanceResponse {
  status?: string;
  error_message?: string;
  rows?: Array<{
    elements?: Array<{
      status?: string;
      duration?: { value?: number };
    }>;
  }>;
}

/**
 * Google Distance Matrix when GOOGLE_MAPS_API_KEY is set, otherwise the
 * town table in site config. A Maps failure falls back to the table so a
 * booking can still be judged.
 */
export async function resolveDriveMinutes(
  from: string,
  to: string,
  options: {
    apiKey?: string | null;
    fetchImpl?: typeof fetch;
  } = {},
): Promise<DriveTime> {
  const apiKey = options.apiKey === undefined ? process.env.GOOGLE_MAPS_API_KEY : options.apiKey;
  const origin = from.trim();
  const destination = to.trim();
  if (!apiKey) return estimateDriveMinutes(origin, destination);

  const cacheKey = `${origin.toLowerCase()}→${destination.toLowerCase()}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const fetchImpl = options.fetchImpl ?? fetch;
  try {
    const params = new URLSearchParams({
      origins: origin,
      destinations: destination,
      mode: "driving",
      units: "imperial",
      key: apiKey,
    });
    const response = await fetchImpl(
      `https://maps.googleapis.com/maps/api/distancematrix/json?${params.toString()}`,
      { method: "GET" },
    );
    if (!response.ok) {
      console.warn(`[woods-hole-rides] Distance Matrix HTTP ${response.status}; using town estimates.`);
      const fallback = estimateDriveMinutes(origin, destination);
      cache.set(cacheKey, fallback);
      return fallback;
    }
    const body = (await response.json()) as GoogleDistanceResponse;
    const element = body.rows?.[0]?.elements?.[0];
    const seconds = element?.status === "OK" ? element.duration?.value : undefined;
    if (!seconds || !Number.isFinite(seconds)) {
      console.warn(
        `[woods-hole-rides] Distance Matrix ${body.status ?? element?.status ?? "no duration"}; using town estimates.`,
      );
      const fallback = estimateDriveMinutes(origin, destination);
      cache.set(cacheKey, fallback);
      return fallback;
    }
    const minutes = Math.min(480, Math.max(1, Math.ceil(seconds / 60)));
    const result: DriveTime = {
      minutes,
      source: "google",
      fromZone: zoneOf(origin),
      toZone: zoneOf(destination),
    };
    cache.set(cacheKey, result);
    return result;
  } catch (error) {
    console.warn("[woods-hole-rides] Distance Matrix request failed; using town estimates.", error);
    const fallback = estimateDriveMinutes(origin, destination);
    cache.set(cacheKey, fallback);
    return fallback;
  }
}
