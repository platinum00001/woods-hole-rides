"use client";
import { useEffect, useRef, useState } from "react";
import { fareFromMiles, geocode, roadMiles, round2, type DistanceSource, type Point } from "@/lib/fareEstimate";

const money = (n: number) => "$" + n.toFixed(2);

export default function FareEstimator() {
  const [pickup, setPickup] = useState("");
  const [dropoff, setDropoff] = useState("");
  const [myLoc, setMyLoc] = useState<Point | null>(null);
  const [discount, setDiscount] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualMiles, setManualMiles] = useState("");
  const [result, setResult] = useState<{ miles: number; source: DistanceSource } | null>(null);
  const [status, setStatus] = useState("");
  const [statusErr, setStatusErr] = useState(false);
  const [busy, setBusy] = useState(false);
  const runId = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function say(msg: string, err = false) { setStatus(msg); setStatusErr(err); }

  async function calculate(auto: boolean, loc: Point | null = myLoc) {
    const id = ++runId.current;
    const mm = parseFloat(manualMiles);
    const hasManual = manualOpen && manualMiles !== "" && isFinite(mm) && mm >= 0;
    if (manualOpen && hasManual && ((!pickup.trim() && !loc) || !dropoff.trim())) {
      setResult({ miles: mm, source: "manual" }); say(""); return;
    }
    if ((!pickup.trim() && !loc) || !dropoff.trim()) {
      if (!auto) say("Please enter both a pickup and a drop-off address.", true);
      return;
    }
    say("Finding your route…"); setBusy(true);
    try {
      const [a, b] = await Promise.all([
        loc ? Promise.resolve<Point | null>(loc) : geocode(pickup).catch(() => null),
        geocode(dropoff).catch(() => null),
      ]);
      if (id !== runId.current) return;
      if (!a || !b) {
        const which = !a && !b ? "both addresses" : !a ? "the pickup address" : "the drop-off address";
        setManualOpen(true);
        say("We couldn't find " + which + ". Check the spelling, or type the trip distance in miles below.", true);
        if (hasManual) setResult({ miles: mm, source: "manual" });
        return;
      }
      const d = await roadMiles(a, b);
      if (id !== runId.current) return;
      setManualOpen(false);
      setResult({ miles: d.miles, source: d.source });
      say("");
    } catch {
      if (id !== runId.current) return;
      setManualOpen(true);
      say("The address lookup isn't available right now. You can type the trip distance in miles below.", true);
    } finally {
      if (id === runId.current) setBusy(false);
    }
  }

  // Debounced auto-estimate once both addresses are present (respectful of free OSM services).
  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    if ((pickup.trim() || myLoc) && dropoff.trim()) {
      timer.current = setTimeout(() => { void calculate(true); }, 900);
    }
    return () => { if (timer.current) clearTimeout(timer.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickup, dropoff, myLoc]);

  function useMyLocation() {
    if (!navigator.geolocation) { say("Location isn't available in this browser. Please type your pickup address.", true); return; }
    say("Getting your location…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = { lat: pos.coords.latitude, lon: pos.coords.longitude, label: "My current location" };
        setMyLoc(p); setPickup("My current location"); say("");
      },
      () => say("We couldn't get your location. Please type your pickup address.", true),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  }

  function onManual(v: string) {
    setManualMiles(v);
    const m = parseFloat(v);
    if (v !== "" && isFinite(m) && m >= 0) setResult({ miles: m, source: "manual" });
  }

  const f = result ? fareFromMiles(result.miles, discount) : null;

  return (
    <form className="card" style={{ maxWidth: 760, margin: "0 auto" }} noValidate
      onSubmit={(e) => { e.preventDefault(); if (timer.current) clearTimeout(timer.current); void calculate(false); }}>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="field">
          <label htmlFor="fe-pickup">Pickup address</label>
          <input id="fe-pickup" className="input" type="text" autoComplete="street-address" placeholder="e.g. 100 Ter Heun Dr, Falmouth, MA"
            value={pickup} onChange={(e) => { setPickup(e.target.value); setMyLoc(null); }} />
          <button type="button" onClick={useMyLocation} className="self-start text-sm font-semibold underline text-navy bg-transparent border-0 cursor-pointer p-1">◎ Use my location</button>
        </div>
        <div className="field">
          <label htmlFor="fe-dropoff">Drop-off address</label>
          <input id="fe-dropoff" className="input" type="text" autoComplete="off" placeholder="e.g. Woods Hole ferry terminal, Woods Hole, MA"
            value={dropoff} onChange={(e) => setDropoff(e.target.value)} />
        </div>
      </div>
      {manualOpen && (
        <div className="field mt-4">
          <label htmlFor="fe-miles">Trip distance in miles</label>
          <input id="fe-miles" className="input" type="number" min={0} step={0.1} inputMode="decimal" placeholder="e.g. 4"
            value={manualMiles} onChange={(e) => onManual(e.target.value)} />
        </div>
      )}
      <label className="mt-5 flex items-center gap-3 font-semibold cursor-pointer">
        <input type="checkbox" checked={discount} onChange={(e) => setDiscount(e.target.checked)} style={{ width: 24, height: 24, accentColor: "#bd8322" }} />
        <span>Transportation insecurity discount (25% off)</span>
      </label>
      <button type="submit" className="btn btn-navy mt-5 w-full sm:w-auto" disabled={busy}>Get estimate</button>
      <p role="status" aria-live="polite" className={"mt-3 font-semibold " + (statusErr ? "text-[#8a4b00]" : "text-muted")}>{status}</p>
      {f && result && (
        <div className="mt-3 rounded-2xl bg-cream border border-line p-5" aria-live="polite" data-testid="fare-result">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            {discount && <s className="text-2xl text-muted"><span className="sr-only">Original estimate </span>{money(f.full)}</s>}
            <b className="text-5xl text-navy font-serif">{money(f.total)}</b>
            <span className="text-muted">estimated fare</span>
          </div>
          <p className="mt-2">Trip distance: about {(Math.round(result.miles * 10) / 10).toFixed(1)} miles
            {result.source === "road" ? " by road" : result.source === "approx" ? " (approximate straight-line estimate)" : " (entered by you)"}</p>
          {discount && <p className="mt-1 font-bold text-[#1f7a3a]">Transportation insecurity discount (25% off) applied: you save {money(round2(f.full - f.discounted))}.</p>}
          <p className="mt-2 text-sm text-muted">Estimate only; final fare by meter.</p>
        </div>
      )}
      <p className="mt-3 text-sm text-muted">Estimate only; final fare by meter. Addresses are looked up with OpenStreetMap.</p>
    </form>
  );
}
