"use client";
import { useState } from "react";

// Fare estimate: shows a dollar figure only. The rate is applied here and never displayed.
const BASE = 3.0;
const PER_MILE = 3.75;
const DISCOUNT = 0.25;

function estimateCents(miles: number, discounted: boolean) {
  let c = Math.round((BASE + PER_MILE * miles) * 100);
  if (discounted) c = Math.round(c * (1 - DISCOUNT));
  return c;
}

async function geocode(q: string): Promise<[number, number]> {
  const r = await fetch(
    "https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&viewbox=-71.2,42.0,-69.9,41.4&q=" + encodeURIComponent(q),
  );
  const j = await r.json();
  if (!j[0]) throw new Error("not found");
  return [Number(j[0].lon), Number(j[0].lat)];
}

async function drivingMiles(a: [number, number], b: [number, number]) {
  const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${a.join(",")};${b.join(",")}?overview=false`);
  const j = await r.json();
  if (!j.routes?.[0]) throw new Error("no route");
  return j.routes[0].distance / 1609.344;
}

export default function FareEstimator() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [miles, setMiles] = useState("");
  const [ti, setTi] = useState(false);
  const [out, setOut] = useState("");
  const [busy, setBusy] = useState(false);

  async function go() {
    let m = parseFloat(miles);
    if (!(m > 0)) {
      if (!from.trim() || !to.trim()) { setOut("Enter the trip miles, or a pickup and destination."); return; }
      setBusy(true); setOut("Working it out…");
      try {
        const raw = await drivingMiles(await geocode(from.trim()), await geocode(to.trim()));
        m = Math.round(raw * 10) / 10;
        setMiles(m.toFixed(1));
      } catch {
        setOut("We could not find those places. Please type the trip miles."); setBusy(false); return;
      }
      setBusy(false);
    }
    const c = estimateCents(m, ti);
    setOut(`$${(c / 100).toFixed(2)} est. ${ti ? "with 25% community discount" : "· final fare by meter"}`);
  }

  return (
    <div className="card" data-testid="fare-estimator">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="field"><label htmlFor="est_from">Pickup</label><input id="est_from" className="input" value={from} onChange={(e) => { setFrom(e.target.value); setOut(""); }} placeholder="Address or place" autoComplete="off" /></div>
        <div className="field"><label htmlFor="est_to">Destination</label><input id="est_to" className="input" value={to} onChange={(e) => { setTo(e.target.value); setOut(""); }} placeholder="Address or place" autoComplete="off" /></div>
        <div className="field"><label htmlFor="est_miles">Trip miles <span className="hint">(or leave blank)</span></label><input id="est_miles" className="input" type="number" min="0" step="0.1" inputMode="decimal" value={miles} onChange={(e) => { setMiles(e.target.value); setOut(""); }} placeholder="e.g. 4" /></div>
      </div>
      <label className="mt-4 flex items-start gap-3 font-semibold">
        <input id="est_ti" type="checkbox" className="mt-1 h-6 w-6" checked={ti} onChange={(e) => { setTi(e.target.checked); setOut(""); }} />
        <span>I’m experiencing transportation insecurity (25% off)</span>
      </label>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <button type="button" className="btn btn-navy" onClick={go} disabled={busy}>Get estimate</button>
        <p id="est_out" role="status" aria-live="polite" className="font-serif text-2xl font-bold text-navy m-0">{out}</p>
      </div>
    </div>
  );
}
