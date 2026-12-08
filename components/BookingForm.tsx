"use client";
import { useMemo, useState } from "react";
import { api } from "@/lib/supabase";
import { etLocalToIso, isoToEtLocal } from "@/lib/time";
import { SERVICE_TYPES, LOCATIONS, ADVANCE_HOURS, discountLabel, ADVANCE_DISCOUNT_IS_PLACEHOLDER, PRICING_NOTE, type ServiceType } from "@/lib/config";

export type Booking = Record<string, any>;
const HOME = "Home or hotel pickup";
const VALET_SPOTS = [...LOCATIONS.map((l) => (l.placeholder ? `${l.name} (placeholder)` : l.name)), HOME];
const AIRPORTS = ["Boston Logan International Airport (BOS)", "Providence T.F. Green International Airport (PVD)"];
const BUS = ["Falmouth bus station", "Woods Hole ferry terminal bus stop"];

export default function BookingForm({ initial, defaultPhone, onSaved, onCancel }: { initial?: Booking | null; defaultPhone?: string; onSaved: (b: Booking) => void; onCancel?: () => void }) {
  const editing = !!initial?.id;
  const [service, setService] = useState<ServiceType>((initial?.service_type as ServiceType) || "ferry_valet");
  const [v, setV] = useState<Record<string, string>>(() => {
    const b = initial || {};
    const s: Record<string, string> = {};
    for (const k of ["pickup_location","pickup_address","return_location","dropoff_address","outbound_sailing","return_sailing","vehicle_make","vehicle_model","vehicle_color","vehicle_plate","keys_notes","accessibility_needs","flight_number","special_instructions","phone"]) s[k] = b[k] ?? "";
    s.passengers = b.passengers != null ? String(b.passengers) : "1";
    s.luggage = b.luggage != null ? String(b.luggage) : "0";
    s.pickup_at = isoToEtLocal(b.pickup_at); s.return_at = isoToEtLocal(b.return_at);
    if (!s.phone && defaultPhone) s.phone = defaultPhone;
    if (!s.pickup_location) s.pickup_location = VALET_SPOTS[1];
    return s;
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setV({ ...v, [k]: e.target.value });

  const eligible = useMemo(() => {
    const iso = etLocalToIso(v.pickup_at);
    if (!iso) return null;
    const base = initial?.created_at ? new Date(initial.created_at).getTime() : Date.now();
    return new Date(iso).getTime() - base >= ADVANCE_HOURS * 3600e3;
  }, [v.pickup_at, initial?.created_at]);

  const ferry = service === "ferry_valet";
  const homePickup = ferry && v.pickup_location === HOME;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      const data: Record<string, unknown> = { ...v, service_type: service, id: initial?.id, pickup_at: etLocalToIso(v.pickup_at), return_at: etLocalToIso(v.return_at) };
      if (ferry && !homePickup) data.pickup_address = null;
      const r = await api<{ booking: Booking }>("booking_save", data);
      onSaved(r.booking);
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }

  const minNow = isoToEtLocal(new Date().toISOString());
  return (
    <form onSubmit={save} className="grid gap-5" data-testid="booking-form">
      <div>
        <span className="lbl">Service</span>
        <div className="seg mt-2" role="group" aria-label="Service type">
          {SERVICE_TYPES.map((s) => (
            <button type="button" key={s.id} aria-pressed={service === s.id} onClick={() => setService(s.id)} data-service={s.id}>
              {s.label}<small>{s.area}</small>
            </button>
          ))}
        </div>
      </div>

      {ferry ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="field"><label htmlFor="pickup_location">Where we meet you / your car</label>
              <select id="pickup_location" className="input" value={v.pickup_location} onChange={set("pickup_location")}>{VALET_SPOTS.map((s) => <option key={s}>{s}</option>)}</select>
              <span className="hint">Ferry valet is available in the Woods Hole area only.</span></div>
            {homePickup ? <div className="field"><label htmlFor="pickup_address">Home or hotel address</label><input id="pickup_address" className="input" value={v.pickup_address} onChange={set("pickup_address")} required placeholder="Street, town" /></div> : <div />}
            <div className="field"><label htmlFor="pickup_at">Drop-off / pickup time (ET)</label><input id="pickup_at" type="datetime-local" className="input" value={v.pickup_at} onChange={set("pickup_at")} required min={editing ? undefined : minNow} /></div>
            <div className="field"><label htmlFor="outbound_sailing">Outbound ferry sailing</label><input id="outbound_sailing" className="input" value={v.outbound_sailing} onChange={set("outbound_sailing")} placeholder="e.g. 9:45 AM to Vineyard Haven" /></div>
            <div className="field"><label htmlFor="return_at">Return — when you want your car back (ET)</label><input id="return_at" type="datetime-local" className="input" value={v.return_at} onChange={set("return_at")} required /></div>
            <div className="field"><label htmlFor="return_sailing">Return ferry sailing</label><input id="return_sailing" className="input" value={v.return_sailing} onChange={set("return_sailing")} placeholder="e.g. 4:30 PM from Oak Bluffs, lands 5:15" /></div>
            <div className="field sm:col-span-2"><label htmlFor="return_location">Where should we deliver your car?</label><input id="return_location" className="input" value={v.return_location} onChange={set("return_location")} placeholder="Ferry terminal curbside, Siren Hobham, or an address" /></div>
          </div>
          <fieldset className="grid gap-4 sm:grid-cols-4">
            <legend className="lbl mb-2">Your vehicle</legend>
            <div className="field"><label htmlFor="vehicle_make">Make</label><input id="vehicle_make" className="input" value={v.vehicle_make} onChange={set("vehicle_make")} required placeholder="Subaru" /></div>
            <div className="field"><label htmlFor="vehicle_model">Model</label><input id="vehicle_model" className="input" value={v.vehicle_model} onChange={set("vehicle_model")} required placeholder="Outback" /></div>
            <div className="field"><label htmlFor="vehicle_color">Color</label><input id="vehicle_color" className="input" value={v.vehicle_color} onChange={set("vehicle_color")} placeholder="Green" /></div>
            <div className="field"><label htmlFor="vehicle_plate">Plate</label><input id="vehicle_plate" className="input" value={v.vehicle_plate} onChange={set("vehicle_plate")} placeholder="MA 1ABC23" /></div>
          </fieldset>
          <div className="field"><label htmlFor="keys_notes">Second set of keys</label><textarea id="keys_notes" className="input !min-h-[80px]" value={v.keys_notes} onChange={set("keys_notes")} placeholder="Leaving a spare with you? Keeping both? Keyless start or anything we should know?" /></div>
        </>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="field"><label htmlFor="pickup_address">Pickup address</label><input id="pickup_address" className="input" value={v.pickup_address} onChange={set("pickup_address")} required placeholder="Street and town" list={service === "airport" ? "airports" : service === "bus" ? "bus" : undefined} /></div>
            <div className="field"><label htmlFor="dropoff_address">Going to</label><input id="dropoff_address" className="input" value={v.dropoff_address} onChange={set("dropoff_address")} required list={service === "airport" ? "airports" : service === "bus" ? "bus" : undefined}
              placeholder={service === "airport" ? "e.g. Boston Logan (BOS)" : service === "bus" ? "e.g. Falmouth bus station" : "Address or place"} /></div>
            <div className="field"><label htmlFor="pickup_at">Pickup time (ET)</label><input id="pickup_at" type="datetime-local" className="input" value={v.pickup_at} onChange={set("pickup_at")} required min={editing ? undefined : minNow} /></div>
            {service === "airport" ? <div className="field"><label htmlFor="flight_number">Flight number</label><input id="flight_number" className="input" value={v.flight_number} onChange={set("flight_number")} placeholder="e.g. B6 1234" /></div> : <div />}
            <div className="field"><label htmlFor="return_at">Return trip time (optional, ET)</label><input id="return_at" type="datetime-local" className="input" value={v.return_at} onChange={set("return_at")} /></div>
            <div className="field"><label htmlFor="return_location">Return pickup place (optional)</label><input id="return_location" className="input" value={v.return_location} onChange={set("return_location")} placeholder="Where we pick you up for the trip home" /></div>
            <div className="field"><label htmlFor="passengers">Passengers</label><input id="passengers" type="number" min={1} max={14} className="input" value={v.passengers} onChange={set("passengers")} required /></div>
            <div className="field"><label htmlFor="luggage">Bags</label><input id="luggage" type="number" min={0} max={20} className="input" value={v.luggage} onChange={set("luggage")} /></div>
          </div>
          <div className="field"><label htmlFor="accessibility_needs">Accessibility needs</label><textarea id="accessibility_needs" className="input !min-h-[80px]" value={v.accessibility_needs} onChange={set("accessibility_needs")} placeholder="Wheelchair (folding or power), walker, help with bags, extra boarding time, service animal…" /></div>
          <datalist id="airports">{AIRPORTS.map((a) => <option key={a} value={a} />)}</datalist>
          <datalist id="bus">{BUS.map((a) => <option key={a} value={a} />)}</datalist>
        </>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="field"><label htmlFor="phone">Phone for day-of contact</label><input id="phone" type="tel" className="input" value={v.phone} onChange={set("phone")} required autoComplete="tel" /></div>
        <div className="field"><label htmlFor="special_instructions">Special instructions</label><input id="special_instructions" className="input" value={v.special_instructions} onChange={set("special_instructions")} placeholder="Gate codes, car seat, pet, anything else" /></div>
      </div>

      <div className={`notice ${eligible ? "notice-ok" : "notice-info"}`} data-testid="discount-note">
        {eligible == null ? <>Book at least {ADVANCE_HOURS} hours ahead to qualify for our advance-booking discount ({discountLabel()}).</>
          : eligible ? <><b>Advance-booking discount:</b> this booking qualifies for {discountLabel()}{ADVANCE_DISCOUNT_IS_PLACEHOLDER ? " (exact amount being finalized)" : ""}.</>
          : <>Pickup is less than {ADVANCE_HOURS} hours away, so the advance-booking discount doesn&apos;t apply — but we&apos;ll do our best to fit you in.</>}
        <span className="block text-sm mt-1 opacity-80">{PRICING_NOTE}</span>
      </div>
      {err ? <div className="notice notice-err" role="alert">{err}</div> : null}
      <div className="flex flex-wrap gap-3">
        <button className="btn btn-order" disabled={busy}>{busy ? "Saving…" : editing ? "Save changes" : "Request booking"}</button>
        {onCancel ? <button type="button" className="btn btn-ghost" onClick={onCancel}>Close</button> : null}
      </div>
    </form>
  );
}
