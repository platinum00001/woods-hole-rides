"use client";

import { useEffect, useMemo, useState } from "react";
import { siteConfig } from "@/config/site";
import { CONFIRMED_CUSTOMER_MESSAGE, ESTIMATE_NOTE, PENDING_CUSTOMER_MESSAGE } from "@/lib/messages";
import { addDaysCivil, formatCivilDate, isSaturday } from "@/lib/time";
import type { BookingResult } from "@/lib/booking";

interface FieldErrors {
  [key: string]: string | undefined;
}

const empty = {
  customerName: "",
  phone: "",
  email: "",
  pickup: "",
  dropoff: "",
  date: "",
  time: "09:00",
  passengers: "1",
  luggage: "",
  specialRequests: "",
};

export function BookingForm({ initialCode }: { initialCode?: string }) {
  const timeZone = siteConfig.scheduling.timeZone;
  const defaultDate = useMemo(() => addDaysCivil(formatCivilDate(new Date(), timeZone), 1), [timeZone]);
  const [fields, setFields] = useState({ ...empty, date: "" });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<BookingResult | null>(null);

  useEffect(() => {
    setFields((current) => ({ ...current, date: current.date || defaultDate }));
  }, [defaultDate]);

  useEffect(() => {
    if (!initialCode) return;
    let cancelled = false;
    void (async () => {
      const response = await fetch(`/api/book/${encodeURIComponent(initialCode)}`);
      if (!response.ok || cancelled) return;
      const body = (await response.json()) as { ride?: BookingResult["ride"] };
      if (!body.ride || cancelled) return;
      const status = body.ride.status === "canceled" ? "pending" : body.ride.status;
      setResult({
        status,
        message:
          body.ride.status === "confirmed"
            ? CONFIRMED_CUSTOMER_MESSAGE
            : body.ride.status === "canceled"
              ? "This ride was canceled."
              : PENDING_CUSTOMER_MESSAGE,
        confirmationCode: body.ride.confirmationCode,
        suggestions: [],
        ride: body.ride,
        scheduleBasis: body.ride.scheduleBasis,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [initialCode]);

  const saturday = fields.date ? isSaturday(fields.date, timeZone) : false;

  useEffect(() => {
    if (!result) return;
    document.querySelector("[data-testid='booking-result']")?.scrollIntoView({ block: "nearest" });
  }, [result]);

  function update(name: keyof typeof empty, value: string) {
    setFields((current) => ({ ...current, [name]: value }));
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setFormError("");
    setFieldErrors({});
    try {
      const response = await fetch("/api/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...fields,
          passengers: Number(fields.passengers),
        }),
      });
      const body = (await response.json()) as BookingResult & { error?: string; fieldErrors?: FieldErrors };
      if (!response.ok) {
        setFormError(body.error || "Please check the form and try again.");
        setFieldErrors(body.fieldErrors ?? {});
        return;
      }
      setResult(body);
      const url = new URL(window.location.href);
      url.searchParams.set("code", body.confirmationCode);
      window.history.replaceState(null, "", url);
    } catch {
      setFormError("The request did not go through. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="booking-layout">
      <aside className={`saturday-note${saturday ? " is-hot" : ""}`}>
        <p className="eyebrow">{saturday ? "This date is a Saturday" : "A note on Saturdays"}</p>
        <p>{siteConfig.saturdayNote}</p>
      </aside>

      {result ? (
        <section
          className={`result result-${result.status}`}
          data-testid="booking-result"
          role="status"
          aria-live="polite"
        >
          <p className="eyebrow">{result.status === "confirmed" ? "Confirmed" : "Request received"}</p>
          <h2>
            {result.ride.status === "confirmed"
              ? "You're on the schedule."
              : result.ride.status === "canceled"
                ? "This ride is canceled."
                : "We'll be in touch."}
          </h2>
          <p className="result-message" data-testid={result.status === "pending" ? "pending-message" : "confirmed-message"}>
            {result.message}
          </p>
          <p className="confirmation-code" data-testid="confirmation-code">
            {result.confirmationCode}
          </p>
          <dl className="result-details">
            <div>
              <dt>When</dt>
              <dd>{result.ride.pickupTimeLabel}</dd>
            </div>
            <div>
              <dt>Pickup</dt>
              <dd>{result.ride.pickup}</dd>
            </div>
            <div>
              <dt>Drop-off</dt>
              <dd>{result.ride.dropoff}</dd>
            </div>
            <div>
              <dt>Passengers</dt>
              <dd>{result.ride.passengers}</dd>
            </div>
          </dl>
          {result.scheduleBasis === "estimate" ? <p className="estimate-note">{ESTIMATE_NOTE}</p> : null}
          {result.suggestions.length > 0 ? (
            <div className="suggestions">
              <p>Nearest open times we can see:</p>
              <ul>
                {result.suggestions.map((suggestion) => (
                  <li key={suggestion.pickupTime}>{suggestion.label}</li>
                ))}
              </ul>
            </div>
          ) : null}
          <button className="btn btn-ghost" type="button" onClick={() => setResult(null)}>
            Request a different time
          </button>
        </section>
      ) : null}

      <form className="booking-form" onSubmit={onSubmit} noValidate>
        {formError ? (
          <p className="form-error" role="alert">
            {formError}
          </p>
        ) : null}
        <div className="form-grid">
          <Field label="Name" error={fieldErrors.customerName} className="span-2">
            <input
              name="customerName"
              autoComplete="name"
              required
              value={fields.customerName}
              onChange={(event) => update("customerName", event.target.value)}
            />
          </Field>
          <Field label="Phone" error={fieldErrors.phone}>
            <input
              name="phone"
              type="tel"
              autoComplete="tel"
              required
              value={fields.phone}
              onChange={(event) => update("phone", event.target.value)}
            />
          </Field>
          <Field label="Email" error={fieldErrors.email}>
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              value={fields.email}
              onChange={(event) => update("email", event.target.value)}
            />
          </Field>
          <Field label="Pickup address" error={fieldErrors.pickup} className="span-2">
            <input
              name="pickup"
              autoComplete="street-address"
              required
              placeholder="Street, town"
              value={fields.pickup}
              onChange={(event) => update("pickup", event.target.value)}
            />
          </Field>
          <Field label="Drop-off address" error={fieldErrors.dropoff} className="span-2">
            <input
              name="dropoff"
              autoComplete="street-address"
              required
              placeholder="Street, town"
              value={fields.dropoff}
              onChange={(event) => update("dropoff", event.target.value)}
            />
          </Field>
          <Field label="Date" error={fieldErrors.date}>
            <input
              name="date"
              type="date"
              required
              min={formatCivilDate(new Date(), timeZone)}
              value={fields.date}
              onChange={(event) => update("date", event.target.value)}
            />
          </Field>
          <Field label="Time (Eastern)" error={fieldErrors.time}>
            <input
              name="time"
              type="time"
              required
              value={fields.time}
              onChange={(event) => update("time", event.target.value)}
            />
          </Field>
          <Field label="Passengers" error={fieldErrors.passengers}>
            <select
              name="passengers"
              value={fields.passengers}
              onChange={(event) => update("passengers", event.target.value)}
            >
              {Array.from({ length: siteConfig.scheduling.maxPassengers }, (_, index) => String(index + 1)).map(
                (count) => (
                  <option key={count} value={count}>
                    {count}
                  </option>
                ),
              )}
            </select>
          </Field>
          <Field label="Luggage count / notes" error={fieldErrors.luggage}>
            <input
              name="luggage"
              value={fields.luggage}
              placeholder="2 bags, a stroller…"
              onChange={(event) => update("luggage", event.target.value)}
            />
          </Field>
          <Field label="Special requests" error={fieldErrors.specialRequests} className="span-2">
            <textarea
              name="specialRequests"
              rows={4}
              value={fields.specialRequests}
              placeholder="Ferry time, car seat, extra stop…"
              onChange={(event) => update("specialRequests", event.target.value)}
            />
          </Field>
        </div>
        <button className="btn btn-primary btn-large" type="submit" disabled={submitting}>
          {submitting ? "Checking the schedule…" : "Request this ride"}
        </button>
        <p className="form-footnote">
          Pickup times are Eastern. If that slot is already spoken for, we keep your request and follow up — the ride
          is confirmed only when the car can make it.
        </p>
      </form>
    </div>
  );
}

function Field({
  label,
  error,
  className,
  children,
}: {
  label: string;
  error?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={className ? `field ${className}` : "field"}>
      <span>{label}</span>
      {children}
      {error ? <small role="alert">{error}</small> : null}
    </label>
  );
}
