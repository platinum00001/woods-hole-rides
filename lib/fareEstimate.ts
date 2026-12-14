// Address-to-address fare estimate: Nominatim geocoding + OSRM road routing,
// falling back to straight-line (haversine) x 1.25 when routing is unavailable. No API keys.
export type Point = { lat: number; lon: number; label?: string };
export type DistanceSource = "road" | "approx" | "manual";

const BASE = 3.0, PER_MILE = 3.75, TI_DISCOUNT = 0.25, ROAD_FACTOR = 1.25;
const METERS_PER_MILE = 1609.344;
// Cape Cod / Massachusetts bias box: left, top, right, bottom
const VIEWBOX = "-70.75,42.05,-69.90,41.20";

export function round2(n: number) { return Math.round((n + Number.EPSILON) * 100) / 100; }

export function fareFromMiles(miles: number, insecure: boolean) {
  const m = Math.max(0, Number(miles) || 0);
  const full = round2(BASE + PER_MILE * m);
  const discounted = round2(full * (1 - TI_DISCOUNT));
  return { miles: m, full, discounted, total: insecure ? discounted : full };
}

export function haversineMiles(a: Point, b: Point) {
  const R = 3958.7613, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

async function getJson(url: string, ms = 10000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { Accept: "application/json" } });
    if (!r.ok) throw new Error("HTTP " + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

const cache = new Map<string, Point>();
export async function geocode(q: string): Promise<Point | null> {
  const query = q.trim();
  if (!query) return null;
  const key = query.toLowerCase();
  const hit = cache.get(key);
  if (hit) return hit;
  const url = "https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&viewbox=" + VIEWBOX + "&q=" + encodeURIComponent(query);
  const j = await getJson(url);
  if (!Array.isArray(j) || !j.length) return null;
  const p = { lat: parseFloat(j[0].lat), lon: parseFloat(j[0].lon), label: j[0].display_name as string };
  cache.set(key, p);
  return p;
}

export async function roadMiles(a: Point, b: Point): Promise<{ miles: number; source: DistanceSource }> {
  const url = "https://router.project-osrm.org/route/v1/driving/" + a.lon + "," + a.lat + ";" + b.lon + "," + b.lat + "?overview=false";
  try {
    const j = await getJson(url);
    if (!j || j.code !== "Ok" || !j.routes?.length) throw new Error("no route");
    return { miles: j.routes[0].distance / METERS_PER_MILE, source: "road" };
  } catch {
    return { miles: haversineMiles(a, b) * ROAD_FACTOR, source: "approx" };
  }
}
