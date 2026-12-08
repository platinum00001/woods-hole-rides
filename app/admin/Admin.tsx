"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/supabase";
import { fmtEt, etLocalToIso } from "@/lib/time";
import { useSession } from "@/components/useAuth";
import StatusBadge from "@/components/StatusBadge";
import { SERVICE_TYPES, STATUSES } from "@/lib/config";

type Row = Record<string, any>;
const svc = (id: string) => SERVICE_TYPES.find((s) => s.id === id)?.short ?? id;

export default function Admin() {
  const { session, ready } = useSession();
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>([]);
  const [msgs, setMsgs] = useState<Row[]>([]);
  const [f, setF] = useState({ status: "", service_type: "", from: "", to: "", q: "", advance_only: false });
  const [err, setErr] = useState("");
  const [denied, setDenied] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api<{ bookings: Row[]; messages: Row[] }>("admin_bookings", {
        ...f, from: f.from ? etLocalToIso(f.from + "T00:00") : null, to: f.to ? etLocalToIso(f.to + "T23:59") : null, with_messages: true,
      });
      setRows(r.bookings); setMsgs(r.messages); setErr("");
    } catch (x) { const m = (x as Error).message; if (/team/i.test(m)) setDenied(true); else setErr(m); }
    finally { setLoading(false); }
  }, [f]);

  useEffect(() => {
    if (!ready) return;
    if (!session) { router.replace("/login?next=/admin"); return; }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, session]);

  async function setStatus(id: string, status: string) {
    try { await api("admin_update", { id, status }); setRows((rs) => rs.map((r) => (r.id === id ? { ...r, status } : r))); } catch (x) { setErr((x as Error).message); }
  }
  async function handled(id: string, h: boolean) {
    try { await api("admin_message_handled", { id, handled: h }); setMsgs((ms) => ms.map((m) => (m.id === id ? { ...m, handled: h } : m))); } catch (x) { setErr((x as Error).message); }
  }

  if (!ready || !session) return <section className="bg-cream"><div className="wrap">Loading…</div></section>;
  if (denied) return (
    <section className="bg-cream"><div className="wrap max-w-xl"><div className="card" data-testid="admin-denied">
      <h1 className="text-3xl">Team only</h1>
      <p className="mt-3">This page is for the Woods Hole Valet team. You&apos;re signed in as {session.user.email}, which isn&apos;t on the team list.</p>
    </div></div></section>
  );

  const counts = Object.fromEntries(STATUSES.map((s) => [s.id, rows.filter((r) => r.status === s.id).length]));
  return (
    <section className="bg-cream" style={{ paddingTop: 40 }}>
      <div className="wrap grid gap-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div><p className="kicker">Team admin</p><h1 className="text-4xl">All bookings</h1></div>
          <div className="flex flex-wrap gap-2">{STATUSES.map((s) => <span key={s.id} className="text-sm"><StatusBadge s={s.id} /> {counts[s.id]}</span>)}</div>
        </div>
        <form className="card grid gap-3 sm:grid-cols-3 lg:grid-cols-7 items-end" style={{ padding: 20 }} onSubmit={(e) => { e.preventDefault(); load(); }} data-testid="admin-filters">
          <div className="field"><label htmlFor="f-status">Status</label><select id="f-status" className="input" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}><option value="">All</option>{STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></div>
          <div className="field"><label htmlFor="f-svc">Service</label><select id="f-svc" className="input" value={f.service_type} onChange={(e) => setF({ ...f, service_type: e.target.value })}><option value="">All</option>{SERVICE_TYPES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></div>
          <div className="field"><label htmlFor="f-from">From</label><input id="f-from" type="date" className="input" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></div>
          <div className="field"><label htmlFor="f-to">To</label><input id="f-to" type="date" className="input" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></div>
          <div className="field"><label htmlFor="f-q">Search</label><input id="f-q" className="input" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} placeholder="Plate, name, flight…" /></div>
          <label className="flex items-center gap-2 font-semibold text-navy"><input type="checkbox" checked={f.advance_only} onChange={(e) => setF({ ...f, advance_only: e.target.checked })} /> Advance only</label>
          <button className="btn btn-navy">Filter</button>
        </form>
        {err ? <div className="notice notice-err" role="alert">{err}</div> : null}
        <div className="overflow-x-auto rounded-[18px] border border-line bg-white">
          <table className="w-full text-left text-[.95rem]" data-testid="admin-table">
            <thead className="bg-[#f4efe4] text-navy"><tr>{["Pickup", "Service", "Customer", "Details", "Return", "Status"].map((h) => <th key={h} className="p-3 font-bold">{h}</th>)}</tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-line align-top" data-id={r.id}>
                  <td className="p-3 whitespace-nowrap">{fmtEt(r.pickup_at)}{r.advance_discount ? <div><span className="tag mt-1">Advance</span></div> : null}{r.is_demo ? <div><span className="tag tag-muted mt-1">Demo</span></div> : null}</td>
                  <td className="p-3">{svc(r.service_type)}</td>
                  <td className="p-3">{r.customer_name || "—"}<div className="text-muted text-sm">{r.customer_email}</div><div className="text-sm">{r.phone}</div></td>
                  <td className="p-3 text-sm max-w-[340px]">
                    {r.service_type === "ferry_valet" ? <>{r.pickup_address || r.pickup_location}<br />{[r.vehicle_color, r.vehicle_make, r.vehicle_model, r.vehicle_plate].filter(Boolean).join(" ")}{r.keys_notes ? <><br /><i>Keys:</i> {r.keys_notes}</> : null}{r.outbound_sailing ? <><br /><i>Out:</i> {r.outbound_sailing}</> : null}</>
                      : <>{r.pickup_address} → {r.dropoff_address}<br />{r.passengers} pax · {r.luggage ?? 0} bags{r.flight_number ? ` · ${r.flight_number}` : ""}{r.accessibility_needs ? <><br /><i>Access:</i> {r.accessibility_needs}</> : null}</>}
                    {r.special_instructions ? <><br /><i>Notes:</i> {r.special_instructions}</> : null}
                  </td>
                  <td className="p-3 text-sm whitespace-nowrap">{r.return_at ? fmtEt(r.return_at) : "—"}{r.return_sailing ? <div className="text-muted">{r.return_sailing}</div> : null}</td>
                  <td className="p-3"><select aria-label="Status" className="input !py-2 !w-auto" value={r.status} onChange={(e) => setStatus(r.id, e.target.value)} data-testid="status-select">{STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></td>
                </tr>
              ))}
              {!rows.length && !loading ? <tr><td className="p-6 text-muted" colSpan={6}>No bookings match these filters.</td></tr> : null}
            </tbody>
          </table>
        </div>
        <div>
          <h2 className="text-2xl mb-3">Contact &amp; partner messages</h2>
          <div className="grid gap-3" data-testid="admin-messages">
            {msgs.map((m) => (
              <div key={m.id} className={`feat on-cream ${m.handled ? "opacity-60" : ""}`} style={{ padding: 18 }}>
                <div className="flex flex-wrap justify-between gap-2"><b>{m.kind === "partner" ? <span className="tag tag-navy mr-2">Partner</span> : null}{m.name}{m.organization ? ` · ${m.organization}` : ""}</b><span className="text-sm text-muted">{fmtEt(m.created_at)}</span></div>
                <div className="text-sm">{[m.email, m.phone, m.topic, m.org_type].filter(Boolean).join(" · ")}</div>
                <p className="mt-1 whitespace-pre-wrap">{m.message}</p>
                <label className="text-sm mt-2 flex gap-2 items-center"><input type="checkbox" checked={m.handled} onChange={(e) => handled(m.id, e.target.checked)} /> Handled</label>
              </div>
            ))}
            {!msgs.length ? <p className="text-muted">No messages yet.</p> : null}
          </div>
        </div>
      </div>
    </section>
  );
}
