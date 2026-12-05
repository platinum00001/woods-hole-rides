import { afterEach, describe, expect, it } from "vitest";
import { clearDriveTimeCache, resolveDriveMinutes } from "@/lib/driveTime";

afterEach(() => {
  clearDriveTimeCache();
});

describe("Google drive times", () => {
  it("uses Distance Matrix when a key is set", async () => {
    const calls: string[] = [];
    const fetchImpl: typeof fetch = async (input) => {
      calls.push(String(input));
      return new Response(
        JSON.stringify({
          status: "OK",
          rows: [{ elements: [{ status: "OK", duration: { value: 1800 } }] }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    };
    const first = await resolveDriveMinutes("Falmouth, MA", "Boston, MA", {
      apiKey: "test-key",
      fetchImpl,
    });
    const second = await resolveDriveMinutes("Falmouth, MA", "Boston, MA", {
      apiKey: "test-key",
      fetchImpl,
    });
    expect(first).toMatchObject({ minutes: 30, source: "google" });
    expect(second.source).toBe("google");
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain("distancematrix");
    expect(calls[0]).toContain("test-key");
  });

  it("falls back to the town table when Maps returns an error", async () => {
    const fetchImpl: typeof fetch = async () =>
      new Response(JSON.stringify({ status: "REQUEST_DENIED" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    const result = await resolveDriveMinutes("Falmouth, MA", "Woods Hole, MA", {
      apiKey: "test-key",
      fetchImpl,
    });
    expect(result.source).toBe("estimate");
    expect(result.minutes).toBe(15);
  });
});
