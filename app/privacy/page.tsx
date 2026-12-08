import type { Metadata } from "next";
import PageHero from "@/components/PageHero";
import { SITE } from "@/lib/config";
export const metadata: Metadata = { title: "Privacy Policy", alternates: { canonical: "/privacy" } };
export default function Privacy() {
  return (
    <>
      <PageHero eyebrow="Privacy" title="Privacy Policy" lead="Last updated December 8, 2026" />
      <section className="bg-paper"><div className="wrap max-w-3xl prose-page">
        <h2>What we collect</h2>
        <p>When you create an account we store your email address and sign-in details (handled by our login provider, Supabase). When you book, we store what you enter: pickup and return times and places, ferry or flight details, vehicle details, keys notes, number of passengers and bags, accessibility needs, instructions and phone number. Contact and partnership forms store your name, contact details and message.</p>
        <h2>How we use it</h2>
        <p>Only to schedule and provide your valet, parking and ride services, to contact you about your bookings, and to answer your messages. We do not sell your information or use it for advertising.</p>
        <h2>Who can see it</h2>
        <p>You can see your own bookings. Our team can see bookings so we can provide the service. Data is stored with Supabase (database and login) and the site is hosted on Vercel. Map embeds are provided by Google Maps.</p>
        <h2>Accessibility information</h2>
        <p>Accessibility needs you share are used only to plan your ride and are visible only to you and our team.</p>
        <h2 id="data-deletion">Deleting your data</h2>
        <p>To delete your account and bookings, email <a href={`mailto:${SITE.email}`}>{SITE.email}</a> from the address on your account, or use the contact form, and we will delete them within 30 days. If you signed in with Google or another provider, this also removes the data we received from it.</p>
        <h2>Contact</h2>
        <p>Questions: <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.</p>
      </div></section>
    </>
  );
}
