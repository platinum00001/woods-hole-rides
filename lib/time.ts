// All booking times are Cape Cod (America/New_York) time, whatever the visitor's device zone is.
const TZ = "America/New_York";

function tzOffsetMinutes(utcMs: number) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(new Date(utcMs)).map((p) => [p.type, p.value]),
  );
  const asUTC = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return (asUTC - utcMs) / 60000;
}

/** "2026-12-10T08:30" (Eastern wall-clock) → ISO UTC string */
export function etLocalToIso(v: string): string | null {
  if (!v) return null;
  const m = v.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!m) return null;
  const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  let ms = guess - tzOffsetMinutes(guess) * 60000;
  ms = guess - tzOffsetMinutes(ms) * 60000;
  return new Date(ms).toISOString();
}

/** ISO → "2026-12-10T08:30" in Eastern time, for datetime-local inputs */
export function isoToEtLocal(iso?: string | null): string {
  if (!iso) return "";
  const ms = new Date(iso).getTime();
  const d = new Date(ms + tzOffsetMinutes(ms) * 60000);
  return d.toISOString().slice(0, 16);
}

export function fmtEt(iso?: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-US", { timeZone: TZ, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) + " ET";
}
