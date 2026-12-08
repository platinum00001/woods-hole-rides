"use client";
import { useRef, useState } from "react";
import { api } from "@/lib/supabase";

export default function ContactForm({ kind = "contact" }: { kind?: "contact" | "partner" }) {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [err, setErr] = useState("");
  const t0 = useRef(Date.now());
  const partner = kind === "partner";

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const data: Record<string, unknown> = Object.fromEntries(f.entries());
    const website_url = data.website_url; delete data.website_url;
    setState("sending"); setErr("");
    try {
      await api("contact", { ...data, kind }, { website_url, t: t0.current });
      setState("sent");
      (e.target as HTMLFormElement).reset();
    } catch (x) { setErr((x as Error).message); setState("error"); }
  }

  if (state === "sent") {
    return (
      <div className="notice notice-ok" role="status" data-testid={`${kind}-sent`}>
        <b>Thank you — we got your {partner ? "partnership inquiry" : "message"}.</b> We'll reply soon by email or phone.
      </div>
    );
  }
  return (
    <form onSubmit={submit} className="grid gap-4" data-testid={`${kind}-form`}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="field"><label htmlFor={`${kind}-name`}>Your name</label><input id={`${kind}-name`} name="name" className="input" required maxLength={120} autoComplete="name" /></div>
        {partner ? (
          <div className="field"><label htmlFor="org">Organization</label><input id="org" name="organization" className="input" required maxLength={160} autoComplete="organization" /></div>
        ) : (
          <div className="field"><label htmlFor="topic">Topic</label>
            <select id="topic" name="topic" className="input" defaultValue="General question">
              <option>General question</option><option>Ferry valet</option><option>Airport or bus ride</option><option>Local ride</option><option>Accessibility needs</option><option>Existing booking</option>
            </select></div>
        )}
        <div className="field"><label htmlFor={`${kind}-email`}>Email</label><input id={`${kind}-email`} name="email" type="email" className="input" maxLength={200} autoComplete="email" /></div>
        <div className="field"><label htmlFor={`${kind}-phone`}>Phone</label><input id={`${kind}-phone`} name="phone" type="tel" className="input" maxLength={40} autoComplete="tel" /></div>
        {partner ? (
          <div className="field sm:col-span-2"><label htmlFor="org_type">We are a…</label>
            <select id="org_type" name="org_type" className="input" defaultValue="business">
              <option value="business">Local business (employee or customer transport)</option>
              <option value="nonprofit">Nonprofit or community program</option>
              <option value="agency">Public agency or transit provider</option>
              <option value="other">Something else</option>
            </select></div>
        ) : null}
      </div>
      <div className="field">
        <label htmlFor={`${kind}-message`}>{partner ? "What transportation do your people need?" : "How can we help?"}</label>
        <textarea id={`${kind}-message`} name="message" className="input" required maxLength={4000}
          placeholder={partner ? "e.g. early shifts, rides to appointments, guest shuttles, typical days and times…" : "Dates, times, where you're going, anything we should know…"} />
        <span className="hint">Add an email or a phone number so we can reply. We never share your details.</span>
      </div>
      <input type="text" name="website_url" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      {state === "error" ? <div className="notice notice-err" role="alert">{err}</div> : null}
      <div><button className="btn btn-navy" disabled={state === "sending"}>{state === "sending" ? "Sending…" : partner ? "Send partnership inquiry" : "Send message"}</button></div>
    </form>
  );
}
