"use client";

import { useCallback, useEffect, useState } from "react";
import type { AdminActionResult, AdminRide, ScheduleView } from "@/lib/booking";
import { siteConfig } from "@/config/site";
import { addDaysCivil, formatCivilDate } from "@/lib/time";

export function AdminApp() {
  const timeZone = siteConfig.scheduling.timeZone;
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [authed, setAuthed] = useState(false);
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [date, setDate] = useState("");
  const [schedule, setSchedule] = useState<ScheduleView | null>(null);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    async (day: string) => {
      setLoadError("");
      const response = await fetch(`/api/admin/schedule?date=${encodeURIComponent(day)}`);
      if (response.status === 401) {
        setAuthed(false);
        return;
      }
      const body = (await response.json()) as ScheduleView & { error?: string };
      if (!response.ok) {
        setLoadError(body.error || "The schedule could not be loaded.");
        return;
      }
      setSchedule(body);
    },
    [],
  );

  useEffect(() => {
    const today = formatCivilDate(new Date(), timeZone);
    setDate(today);
    void (async () => {
      const response = await fetch("/api/admin/session");
      if (response.status === 503) {
        setConfigured(false);
        return;
      }
      setConfigured(true);
      if (response.ok) {
        setAuthed(true);
        await load(today);
      }
    })();
  }, [load, timeZone]);

  async function onLogin(event: React.FormEvent) {
    event.preventDefault();
    setLoginError("");
    const response = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    const body = (await response.json()) as { error?: string; configured?: boolean };
    if (response.status === 503 || body.configured === false) {
      setConfigured(false);
      return;
    }
    if (!response.ok) {
      setLoginError(body.error || "That password is not right.");
      return;
    }
    setPassword("");
    setAuthed(true);
    await load(date || formatCivilDate(new Date(), timeZone));
  }

  async function onLogout() {
    await fetch("/api/admin/logout", { method: "POST" });
    setAuthed(false);
    setSchedule(null);
  }

  async function act(id: string, action: "confirm" | "cancel" | "reschedule", extra?: { date: string; time: string }) {
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(`/api/admin/rides/${encodeURIComponent(id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...extra }),
      });
      const body = (await response.json()) as AdminActionResult & { error?: string };
      if (!response.ok) {
        setNotice(body.error || "The schedule could not be updated.");
        return;
      }
      setNotice(body.message);
      await load(date);
    } finally {
      setBusy(false);
    }
  }

  if (configured === false) {
    return (
      <div className="admin-card">
        <p className="eyebrow">Schedule</p>
        <h1>The admin password is not set.</h1>
        <p>Add ADMIN_PASSWORD to the environment, then reload this page.</p>
      </div>
    );
  }

  if (!authed) {
    return (
      <form className="admin-card admin-login" onSubmit={onLogin}>
        <p className="eyebrow">Schedule</p>
        <h1>Owner sign-in</h1>
        <p>The day book for {siteConfig.businessName}. This page is not linked in the public menu.</p>
        <label className="field">
          <span>Password</span>
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </label>
        {loginError ? (
          <p className="form-error" role="alert">
            {loginError}
          </p>
        ) : null}
        <button className="btn btn-primary" type="submit">
          Open the schedule
        </button>
      </form>
    );
  }

  return (
    <div data-testid="admin-board">
      <div className="admin-toolbar">
        <div>
          <p className="eyebrow">Owner schedule</p>
          <h1>The day book</h1>
        </div>
        <button className="btn btn-ghost" type="button" onClick={() => void onLogout()}>
          Sign out
        </button>
      </div>
      <div className="day-switch">
        <button
          className="btn btn-ghost"
          type="button"
          onClick={() => {
            const next = addDaysCivil(date, -1);
            setDate(next);
            void load(next);
          }}
        >
          Previous
        </button>
        <label className="field">
          <span className="visually-hidden">Date</span>
          <input
            type="date"
            value={date}
            onChange={(event) => {
              setDate(event.target.value);
              if (event.target.value) void load(event.target.value);
            }}
          />
        </label>
        <button
          className="btn btn-ghost"
          type="button"
          onClick={() => {
            const next = addDaysCivil(date, 1);
            setDate(next);
            void load(next);
          }}
        >
          Next
        </button>
      </div>
      <p className="aside-note">
        Times are Eastern. A blocked window includes the drive to the pickup, the trip, the drive onward, and a{" "}
        {siteConfig.scheduling.bufferMinutes}-minute buffer. Neighboring rides can share the repositioning drive.
      </p>
      {notice ? (
        <p className="form-note" role="status">
          {notice}
        </p>
      ) : null}
      {loadError ? (
        <p className="form-error" role="alert">
          {loadError}
        </p>
      ) : null}

      <div className="vehicle-grid">
        {(schedule?.vehicles ?? []).map((vehicle) => (
          <section className="vehicle-column" key={vehicle.id}>
            <header>
              <h2>{vehicle.name}</h2>
              <p>{vehicle.active ? "On the schedule" : "Inactive"}</p>
            </header>
            {vehicle.conflicts.length > 0 ? (
              <p className="form-error" role="alert">
                {vehicle.conflicts.length} tight connection{vehicle.conflicts.length === 1 ? "" : "s"} on this car.
                Check the rides below.
              </p>
            ) : null}
            {vehicle.rides.length === 0 ? <p className="empty">Nothing confirmed this day.</p> : null}
            {vehicle.rides.map((ride) => (
              <RideCard key={ride.id} ride={ride} busy={busy} onAct={act} confirmed />
            ))}
          </section>
        ))}
      </div>

      <section className="pending-board">
        <h2>Needs a call</h2>
        <p>Pending requests do not hold a vehicle. Confirming runs the availability check again.</p>
        {(schedule?.pending ?? []).length === 0 ? <p className="empty">No pending requests.</p> : null}
        <div className="pending-list">
          {(schedule?.pending ?? []).map((ride) => (
            <RideCard key={ride.id} ride={ride} busy={busy} onAct={act} />
          ))}
        </div>
      </section>
    </div>
  );
}

function RideCard({
  ride,
  busy,
  confirmed = false,
  onAct,
}: {
  ride: AdminRide;
  busy: boolean;
  confirmed?: boolean;
  onAct: (id: string, action: "confirm" | "cancel" | "reschedule", extra?: { date: string; time: string }) => Promise<void>;
}) {
  const [date, setDate] = useState(ride.date);
  const [time, setTime] = useState(ride.time);

  useEffect(() => {
    setDate(ride.date);
    setTime(ride.time);
  }, [ride.date, ride.time]);

  return (
    <article className="ride-card">
      <p className="ride-time">{ride.pickupTimeLabel}</p>
      <h3>
        {ride.pickup} → {ride.dropoff}
      </h3>
      <p>
        {ride.customerName} · {ride.phone}
      </p>
      <p className="ride-meta">
        {ride.passengers} passenger{ride.passengers === 1 ? "" : "s"}
        {ride.luggage ? ` · ${ride.luggage}` : ""}
        {ride.tripMinutes != null ? ` · about ${ride.tripMinutes} min` : ""}
        {ride.scheduleBasis === "estimate" ? " · estimate" : ""}
      </p>
      {ride.blockStartLabel && ride.blockEndLabel ? (
        <p className="ride-meta">
          Blocked {ride.blockStartLabel} – {ride.blockEndLabel}
        </p>
      ) : null}
      {ride.specialRequests ? <p className="ride-meta">{ride.specialRequests}</p> : null}
      <p className="ride-code">{ride.id}</p>
      <div className="ride-actions">
        {confirmed ? null : (
          <button className="btn btn-primary" type="button" disabled={busy} onClick={() => void onAct(ride.id, "confirm")}>
            Confirm this time
          </button>
        )}
        <button className="btn btn-ghost" type="button" disabled={busy} onClick={() => void onAct(ride.id, "cancel")}>
          Cancel
        </button>
      </div>
      <div className="reschedule">
        <label>
          <span className="visually-hidden">New date</span>
          <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
        </label>
        <label>
          <span className="visually-hidden">New time</span>
          <input type="time" value={time} onChange={(event) => setTime(event.target.value)} />
        </label>
        <button
          className="btn btn-ghost"
          type="button"
          disabled={busy || !date || !time}
          onClick={() => void onAct(ride.id, "reschedule", { date, time })}
        >
          {confirmed ? "Move" : "Try this time"}
        </button>
      </div>
    </article>
  );
}
