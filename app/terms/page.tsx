import type { Metadata } from "next";
import PageHero from "@/components/PageHero";
import { SITE, NOT_AFFILIATED } from "@/lib/config";
export const metadata: Metadata = { title: "Terms of Service", alternates: { canonical: "/terms" } };
export default function Terms() {
  return (
    <>
      <PageHero eyebrow="Terms" title="Terms of Service" lead="Last updated December 8, 2026" />
      <section className="bg-paper"><div className="wrap max-w-3xl prose-page">
        <h2>Booking requests</h2>
        <p>A booking made on this site is a request. It is confirmed only when we mark it &quot;Confirmed&quot; and agree the price with you. Please give accurate times, locations, ferry and flight details.</p>
        <h2>Changes and cancellations</h2>
        <p>You can edit or cancel a booking online while it is &quot;Requested&quot; or &quot;Confirmed&quot;. Once your car is parked or a ride is under way, please contact us to make changes.</p>
        <h2>Advance-booking discount</h2>
        <p>Bookings made at least 24 hours before the pickup time are flagged as eligible for our advance-booking discount. The discount amount and any conditions are confirmed with your booking.</p>
        <h2>Vehicles and keys</h2>
        <p>For valet service you agree that our team may drive and park your vehicle for the booked service. Please remove valuables and tell us about anything unusual about your vehicle or keys.</p>
        <h2>Independence</h2>
        <p>{NOT_AFFILIATED}</p>
        <h2>Contact</h2>
        <p>{SITE.name} · <a href={`mailto:${SITE.email}`}>{SITE.email}</a></p>
        <p className="text-sm text-muted">These terms are a starting template and will be reviewed by the business owner before launch.</p>
      </div></section>
    </>
  );
}
