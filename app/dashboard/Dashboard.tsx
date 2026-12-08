"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, supabase } from "@/lib/supabase";
import { fmtEt } from "@/lib/time";
import { useSession } from "@/components/useAuth";
import BookingForm, { type Booking } from "@/components/BookingForm";
import StatusBadge from "@/components/StatusBadge";
import { SERVICE_TYPES, discountLabel } from "@/lib/config";

const svc = (id: string) => SERVICE_TYPES.find((s) => s.id === id)?.label ?? id;

export default function Dashboard() {
  const { session, ready } = useSession();
  const router = useRouter();
  const [me, setMe] = useState<{ is_admin: boolean; profile: { full_name?: string; phone?: string } | null } | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [editing, setEditing] = useState<Booking | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [flash, setFlash] = useState("");
  const [err, setErr] = useState("");
  const [profile, setProfile] = useState({ full_name: "", phone: "" });

  const load = useCallback(async () => {
    try {
      const [m, b] = await Promise.all([api("me"), api<{ bookings: Booking[] }>("bookings_list")]);
      setMe(m); setBookings(b.bookings);
      setProfile({ full_name: m.profile?.full_name ?? "", phone: m.profile?.phone ?? "" });
    } catch (x) { setErr((x as Error).message); }
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (!session) { router.replace("/login?next=/dashboard"); return; }
    load();
    if (typeof window !== "undefined" && window.location.hash === "#new") setShowNew(true);
  }, [ready, session, load, router]);

  async function cancel(b: Booking) {
    if (!confirm("Cancel this booking?")) return;
    try { await api("booking_cancel", { id: b.id }); setFlash("Booking cancelled."); load(); } catch (x) { setErr((x as Error).message); }
  }
  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    try { await api("profile_save", profile); setFlash("Profile saved."); } catch (x) { setErr((x as Error).message); }
  }

  if (!ready || !session) return <section className="bg-cream"><div className="wrap">Loading…</div></section>;
  const active = bookings.filter((b) => !["completed", "cancelled"].includes(b.status));
  const past = bookings.filter((b) => ["completed", "cancelled"].includes(b.status));

  const Card = ({ b }: { b: Booking }) => (
    <article className="feat on-cream" style={{ padding: 22 }} data-testid="booking-card" data-id={b.id}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="!normal-case !tracking-normal !text-xl font-serif">{svc(b.service_type)}</h3>
        <StatusBadge s={b.status} />
      </div>
      <dl className="mt-3 grid gap-1 text-[#333b4a] text-[.97rem]">
        <div><b>Pickup:</b> {fmtEt(b.pickup_at)} · {b.service_type === "ferry_valet" ? (b.pickup_address || b.pickup_location) : b.pickup_address}</div>
        {b.dropoff_address ? <div><b>To:</b> {b.dropoff_address}</div> : null}
        {b.return_at ? <div><b>Return:</b> {fmtEt(b.return_at)}{b.return_location ? ` · ${b.return_location}` : ""}</div> : null}
        {b.outbound_sailing || b.return_sailing ? <div><b>Ferry:</b> {[b.outbound_sailing, b.return_sailing].filter(Boolean).join(" / ")}</div> : null}
        {b.vehicle_make ? <div><b>Vehicle:</b> {[b.vehicle_color, b.vehicle_make, b.vehicle_model].filter(Boolean).join(" ")}{b.vehicle_plate ? ` · ${b.vehicle_plate}` : ""}</div> : null}
        {b.passengers ? <div><b>Passengers:</b> {b.passengers}{b.luggage != null ? ` · Bags: ${b.luggage}` : ""}{b.flight_number ? ` · Flight ${b.flight_number}` : ""}</div> : null}
        {b.accessibility_needs ? <div><b>Accessibility:</b> {b.accessibility_needs}</div> : null}
        {b.advance_discount ? <div><span className="tag">Advance discount · {discountLabel()}</span></div> : null}
      </dl>
      {["requested", "confirmed"].includes(b.status) ? (
        <div className="flex gap-3 mt-4">
          <button className="btn btn-navy btn-sm" onClick={() => { setEditing(b); setShowNew(false); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Edit</button>
          <button className="btn btn-ghost btn-sm" onClick={() => cancel(b)}>Cancel booking</button>
        </div>
      ) : null}
    </article>
  );

  return (
    <>
      <section className="hero hero-sm" style={{ padding: 0 }}>
        <div className="wrap inner"><div>
          <p className="eyebrow">My bookings</p>
          <h1>Hello{profile.full_name ? `, ${profile.full_name.split(" ")[0]}` : ""}!</h1>
          <p className="lead">Signed in as {session.user.email}. Schedule valet, airport, bus and local rides any time — 24/7, in advance.</p>
          <div className="ctas">
            <button className="btn btn-order" onClick={() => { setShowNew(true); setEditing(null); }}>New booking</button>
            {me?.is_admin ? <Link className="btn btn-outline" href="/admin">Team admin</Link> : null}
            <button className="btn btn-outline" onClick={async () => { await supabase().auth.signOut(); router.replace("/"); }}>Sign out</button>
          </div>
        </div></div>
      </section>
      <section className="bg-cream" id="new">
        <div className="wrap grid gap-8">
          {flash ? <div className="notice notice-ok" role="status" data-testid="flash">{flash}</div> : null}
          {err ? <div className="notice notice-err" role="alert">{err}</div> : null}
          {showNew || editing ? (
            <div className="card">
              <h2 className="text-3xl mb-5">{editing ? "Edit booking" : "New booking"}</h2>
              <BookingForm key={editing?.id ?? "new"} initial={editing} defaultPhone={profile.phone}
                onSaved={(b) => { setFlash(editing ? "Booking updated." : "Booking requested! We'll confirm it soon."); setEditing(null); setShowNew(false); setErr(""); load(); void b; }}
                onCancel={() => { setEditing(null); setShowNew(false); }} />
            </div>
          ) : null}
          <div>
            <h2 className="text-3xl mb-4">Upcoming &amp; active</h2>
            {active.length ? <div className="grid gap-4 md:grid-cols-2">{active.map((b) => <Card key={b.id} b={b} />)}</div>
              : <p className="text-muted" data-testid="no-bookings">No active bookings yet. <button className="underline" onClick={() => setShowNew(true)}>Make your first booking</button>.</p>}
          </div>
          {past.length ? (<div><h2 className="text-2xl mb-4">Past &amp; cancelled</h2><div className="grid gap-4 md:grid-cols-2">{past.map((b) => <Card key={b.id} b={b} />)}</div></div>) : null}
          <form className="card grid gap-4 sm:grid-cols-[1fr_1fr_auto] items-end" onSubmit={saveProfile}>
            <div className="field"><label htmlFor="pf-name">Your name</label><input id="pf-name" className="input" value={profile.full_name} onChange={(e) => setProfile({ ...profile, full_name: e.target.value })} maxLength={120} /></div>
            <div className="field"><label htmlFor="pf-phone">Phone</label><input id="pf-phone" className="input" type="tel" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} maxLength={40} /></div>
            <button className="btn btn-navy">Save profile</button>
            <p className="sm:col-span-3 text-sm text-muted">Want your data deleted? See <Link href="/privacy#data-deletion">Privacy → Deleting your data</Link>.</p>
          </form>
        </div>
      </section>
    </>
  );
}
