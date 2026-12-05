/**
 * Woods Hole Rides — public site copy and scheduling settings.
 *
 * This file is imported by the browser. Do not put API keys, passwords,
 * or other secrets here. Those belong in environment variables (see .env.example).
 *
 * Replace PHONE_PLACEHOLDER, EMAIL_PLACEHOLDER, and the rates copy when
 * the owner has real details. Add a vehicle by appending to `vehicles`.
 */

export const ZONES = [
  "falmouth",
  "woodsHole",
  "mashpee",
  "bourne",
  "sandwich",
  "hyannis",
  "plymouth",
  "providence",
  "boston",
] as const;

export type Zone = (typeof ZONES)[number];

export interface VehicleConfig {
  id: string;
  name: string;
  /** Inactive vehicles stay on the sheet but are not offered new rides. */
  active: boolean;
}

export interface ServiceHighlight {
  title: string;
  detail: string;
}

export interface ZoneRule {
  zone: Zone;
  label: string;
  /**
   * First matching rule wins. Keep specific places (Woods Hole, Logan)
   * above broader town names.
   */
  pattern: RegExp;
}

/**
 * One-way minutes used only when GOOGLE_MAPS_API_KEY is unset.
 * Figures are scheduling estimates, not quoted fares or guaranteed drive times.
 * Same-town times are not zero: two stops in Falmouth still take time.
 * Each pair is mirrored in both directions.
 */
const SAME_ZONE_MINUTES: Record<Zone, number> = {
  falmouth: 15,
  woodsHole: 10,
  mashpee: 15,
  bourne: 15,
  sandwich: 15,
  hyannis: 15,
  plymouth: 15,
  providence: 20,
  boston: 25,
};

const DRIVE_TIME_PAIRS: Array<[Zone, Zone, number]> = [
  ["falmouth", "woodsHole", 15],
  ["falmouth", "mashpee", 20],
  ["falmouth", "bourne", 25],
  ["falmouth", "sandwich", 30],
  ["falmouth", "hyannis", 35],
  ["falmouth", "plymouth", 50],
  ["falmouth", "providence", 90],
  // About 60–75 minutes. Live traffic replaces this when a Maps key is set.
  ["falmouth", "boston", 75],
  ["woodsHole", "mashpee", 25],
  ["woodsHole", "bourne", 30],
  ["woodsHole", "sandwich", 35],
  ["woodsHole", "hyannis", 40],
  ["woodsHole", "plymouth", 55],
  ["woodsHole", "providence", 95],
  ["woodsHole", "boston", 80],
  ["mashpee", "bourne", 20],
  ["mashpee", "sandwich", 25],
  ["mashpee", "hyannis", 25],
  ["mashpee", "plymouth", 45],
  ["mashpee", "providence", 85],
  ["mashpee", "boston", 70],
  ["bourne", "sandwich", 15],
  ["bourne", "hyannis", 30],
  ["bourne", "plymouth", 35],
  ["bourne", "providence", 70],
  ["bourne", "boston", 60],
  ["sandwich", "hyannis", 35],
  ["sandwich", "plymouth", 30],
  ["sandwich", "providence", 65],
  ["sandwich", "boston", 55],
  ["hyannis", "plymouth", 55],
  ["hyannis", "providence", 100],
  ["hyannis", "boston", 85],
  ["plymouth", "providence", 60],
  ["plymouth", "boston", 45],
  ["providence", "boston", 60],
];

export type DriveTimeTable = Record<Zone, Record<Zone, number>>;

function buildDriveTimeTable(): DriveTimeTable {
  const table = {} as DriveTimeTable;
  for (const zone of ZONES) {
    table[zone] = {} as Record<Zone, number>;
    table[zone][zone] = SAME_ZONE_MINUTES[zone];
  }
  for (const [from, to, minutes] of DRIVE_TIME_PAIRS) {
    if (from === to) throw new Error(`Drive time pair ${from} cannot be on the diagonal.`);
    if (table[from][to] !== undefined) throw new Error(`Duplicate drive time pair ${from} → ${to}.`);
    if (!Number.isInteger(minutes) || minutes <= 0) {
      throw new Error(`Drive time ${from} → ${to} must be a positive whole number of minutes.`);
    }
    table[from][to] = minutes;
    table[to][from] = minutes;
  }
  for (const from of ZONES) {
    for (const to of ZONES) {
      if (!Number.isInteger(table[from][to]) || table[from][to] <= 0) {
        throw new Error(`Missing drive time estimate for ${from} → ${to}.`);
      }
    }
  }
  return table;
}

export const zoneRules: ZoneRule[] = [
  { zone: "boston", label: "Boston / Logan", pattern: /\b(logan|boston)\b/i },
  { zone: "providence", label: "Providence", pattern: /\bprovidence\b/i },
  { zone: "plymouth", label: "Plymouth", pattern: /\bplymouth\b/i },
  { zone: "hyannis", label: "Hyannis", pattern: /\b(hyannis|barnstable)\b/i },
  { zone: "sandwich", label: "Sandwich", pattern: /\bsandwich\b/i },
  { zone: "bourne", label: "Bourne", pattern: /\b(bourne|sagamore|buzzards\s+bay)\b/i },
  { zone: "mashpee", label: "Mashpee", pattern: /\bmashpee\b/i },
  {
    zone: "woodsHole",
    label: "Woods Hole",
    pattern: /\b(woods\s*hole|woodshole|steamship|quissett)\b/i,
  },
  {
    zone: "falmouth",
    label: "Falmouth",
    pattern: /\b(falmouth|teaticket|hatchville|waquoit|menauhant|sippewissett)\b/i,
  },
];

export const siteConfig = {
  businessName: "Woods Hole Rides",
  tagline: "Local rides for Falmouth, Woods Hole, and the ferry.",
  description:
    "Local ride booking for Falmouth, Woods Hole, the Steamship Authority ferry terminal, Cape airports, and Boston or Logan by request.",
  /** Shown everywhere a phone number belongs. Replace with the real number. */
  phoneDisplay: "PHONE_PLACEHOLDER",
  /** Shown on the contact page and in the footer. Replace with the real inbox. */
  emailDisplay: "EMAIL_PLACEHOLDER",
  rates: {
    heading: "Call for a quote",
    detail:
      "Fares are not listed on this site yet. Call, or send the trip through the booking form, and we will confirm the price together with the time.",
  },
  /**
   * Shown on the booking form. Saturdays are busy, so the form asks for a
   * complete trip up front. This note is informational — it does not block a time.
   */
  saturdayNote:
    "Saturday times fill fast. Please include a phone number and the full pickup and drop-off addresses so we can confirm quickly.",
  serviceHighlights: [
    {
      title: "Falmouth",
      detail: "Village streets, beaches, and neighborhoods across town.",
    },
    {
      title: "Woods Hole",
      detail: "The village and the Steamship Authority ferry terminal.",
    },
    {
      title: "Cape airports",
      detail: "Hyannis and other Cape airports.",
    },
    {
      title: "Boston & Logan",
      detail: "Long-distance rides by request, when the car is free.",
    },
  ] satisfies ServiceHighlight[],
  /** Towns covered by the estimate table, besides Falmouth and Woods Hole. */
  alsoServing: ["Mashpee", "Bourne", "Sandwich", "Hyannis", "Plymouth", "Providence"],
  scheduling: {
    timeZone: "America/New_York",
    /** Turnaround added between a drop-off and the next pickup. */
    bufferMinutes: 15,
    /**
     * Used when an address does not match a known town and Google Maps is off.
     * Kept long on purpose so an unknown trip cannot sneak between two bookings.
     */
    unknownDriveMinutes: 120,
    /** The car waits here when nothing is on the book. Center of Falmouth. */
    baseAddress: "Falmouth, MA",
    baseLabel: "Falmouth town center",
    /** Change this to match the actual car. The form rejects larger parties. */
    maxPassengers: 6,
    /** A pickup must be at least this many minutes from now. */
    minLeadMinutes: 0,
    maxAdvanceDays: 180,
    suggestionStepMinutes: 15,
    /** How far before and after the requested time we look for an opening. */
    suggestionWindowMinutes: 240,
    maxSuggestions: 3,
    /**
     * One vehicle today. Append another active vehicle and new requests
     * can confirm on whichever car is free.
     */
    vehicles: [{ id: "vehicle-1", name: "Vehicle 1", active: true }] satisfies VehicleConfig[],
    driveTimeEstimates: buildDriveTimeTable(),
    zoneRules,
  },
};

export type SiteConfig = typeof siteConfig;
