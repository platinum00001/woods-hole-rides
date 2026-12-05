import { describe, expect, it } from "vitest";
import { formatOffsetIso, weekdayOfCivilDate, zonedTimeToUtc } from "@/lib/time";

describe("Eastern Time conversion", () => {
  it("converts a summer morning to UTC and back", () => {
    const instant = zonedTimeToUtc("2026-06-06", "08:00", "America/New_York");
    expect(instant?.toISOString()).toBe("2026-06-06T12:00:00.000Z");
    expect(formatOffsetIso(instant!, "America/New_York")).toBe("2026-06-06T08:00:00-04:00");
  });

  it("converts a winter morning with the standard-time offset", () => {
    const instant = zonedTimeToUtc("2026-01-06", "08:00", "America/New_York");
    expect(instant?.toISOString()).toBe("2026-01-06T13:00:00.000Z");
    expect(formatOffsetIso(instant!, "America/New_York")).toBe("2026-01-06T08:00:00-05:00");
  });

  it("rejects the missing hour at the start of daylight saving time", () => {
    expect(zonedTimeToUtc("2026-03-08", "02:30", "America/New_York")).toBeNull();
  });

  it("keeps a ride just before midnight on that civil date", () => {
    const instant = zonedTimeToUtc("2026-06-06", "23:30", "America/New_York");
    expect(formatOffsetIso(instant!, "America/New_York")).toBe("2026-06-06T23:30:00-04:00");
    expect(weekdayOfCivilDate("2026-06-06", "America/New_York")).toBe("Saturday");
    expect(weekdayOfCivilDate("2026-06-07", "America/New_York")).toBe("Sunday");
  });
});
