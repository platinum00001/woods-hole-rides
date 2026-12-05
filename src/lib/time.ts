export function pad(value: number, width = 2): string {
  return String(value).padStart(width, "0");
}

export function isValidCivilDate(date: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const utc = new Date(Date.UTC(year, month - 1, day));
  return utc.getUTCFullYear() === year && utc.getUTCMonth() === month - 1 && utc.getUTCDate() === day;
}

export function isValidClock(time: string): boolean {
  const match = /^(\d{2}):(\d{2})$/.exec(time);
  if (!match) return false;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59;
}

export interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export function getZonedParts(date: Date, timeZone: string): ZonedParts {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const bag: Record<string, string> = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== "literal") bag[part.type] = part.value;
  }
  let hour = Number(bag.hour);
  let day = Number(bag.day);
  let month = Number(bag.month);
  let year = Number(bag.year);
  if (hour === 24) {
    hour = 0;
    const rolled = new Date(Date.UTC(year, month - 1, day + 1));
    year = rolled.getUTCFullYear();
    month = rolled.getUTCMonth() + 1;
    day = rolled.getUTCDate();
  }
  return {
    year,
    month,
    day,
    hour,
    minute: Number(bag.minute),
    second: Number(bag.second),
  };
}

/** Minutes to add to UTC to get local wall time. Eastern Daylight Time is -240. */
export function getTimeZoneOffsetMinutes(date: Date, timeZone: string): number {
  const parts = getZonedParts(date, timeZone);
  const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  return Math.round((asUtc - date.getTime()) / 60000);
}

/**
 * Interpret a civil date and clock time in `timeZone`.
 * Returns null when the clock time does not exist (for example 2:30 AM
 * at the start of daylight saving time).
 */
export function zonedTimeToUtc(date: string, time: string, timeZone: string): Date | null {
  if (!isValidCivilDate(date) || !isValidClock(time)) return null;
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, 0);
  const offset1 = getTimeZoneOffsetMinutes(new Date(utcGuess), timeZone);
  let instant = utcGuess - offset1 * 60000;
  const offset2 = getTimeZoneOffsetMinutes(new Date(instant), timeZone);
  if (offset2 !== offset1) instant = utcGuess - offset2 * 60000;
  const check = getZonedParts(new Date(instant), timeZone);
  if (
    check.year !== year ||
    check.month !== month ||
    check.day !== day ||
    check.hour !== hour ||
    check.minute !== minute
  ) {
    return null;
  }
  return new Date(instant);
}

export function formatOffsetIso(date: Date, timeZone: string): string {
  const parts = getZonedParts(date, timeZone);
  const offset = getTimeZoneOffsetMinutes(date, timeZone);
  const sign = offset >= 0 ? "+" : "-";
  const absolute = Math.abs(offset);
  const offsetHours = pad(Math.floor(absolute / 60));
  const offsetMinutes = pad(absolute % 60);
  return `${pad(parts.year, 4)}-${pad(parts.month)}-${pad(parts.day)}T${pad(parts.hour)}:${pad(parts.minute)}:${pad(parts.second)}${sign}${offsetHours}:${offsetMinutes}`;
}

export function formatCivilDate(date: Date, timeZone: string): string {
  const parts = getZonedParts(date, timeZone);
  return `${pad(parts.year, 4)}-${pad(parts.month)}-${pad(parts.day)}`;
}

export function formatClock(date: Date, timeZone: string): string {
  const parts = getZonedParts(date, timeZone);
  return `${pad(parts.hour)}:${pad(parts.minute)}`;
}

export function formatWhen(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(date);
}

export function weekdayOfCivilDate(date: string, timeZone: string): string | null {
  const instant = zonedTimeToUtc(date, "12:00", timeZone);
  if (!instant) return null;
  return new Intl.DateTimeFormat("en-US", { timeZone, weekday: "long" }).format(instant);
}

export function isSaturday(date: string, timeZone: string): boolean {
  return weekdayOfCivilDate(date, timeZone) === "Saturday";
}

export function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60000);
}

export function addDaysCivil(date: string, days: number): string {
  if (!isValidCivilDate(date)) throw new Error(`Invalid date ${date}.`);
  const [year, month, day] = date.split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day + days));
  return utc.toISOString().slice(0, 10);
}

export function civilDayDiff(later: string, earlier: string): number {
  const [y1, m1, d1] = later.split("-").map(Number);
  const [y0, m0, d0] = earlier.split("-").map(Number);
  return Math.round((Date.UTC(y1, m1 - 1, d1) - Date.UTC(y0, m0 - 1, d0)) / 86400000);
}
