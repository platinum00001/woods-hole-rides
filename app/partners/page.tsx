import type { Metadata } from "next";
import PageHero from "@/components/PageHero";
import ContactForm from "@/components/ContactForm";

export const metadata: Metadata = {
  title: "For Businesses & Nonprofits",
  description: "Employee and customer transport for Cape Cod businesses, and ride support for nonprofits and community programs in Falmouth and Woods Hole.",
  alternates: { canonical: "/partners" },
};

const OFFERS = [
  { t: "Employee transport", d: "Get staff to early, late and seasonal shifts — from Falmouth, Woods Hole, the ferry or the bus." },
  { t: "Customer & guest rides", d: "Rides for your guests, patients or customers to and from your door, the ferry, the bus or the airport." },
  { t: "Nonprofit & community programs", d: "Reliable rides for the people your organization serves — appointments, jobs, groceries and services." },
  { t: "Scheduled & recurring trips", d: "Set up regular pickups booked in advance, so your people can count on them." },
];

export default function Partners() {
  return (
    <>
      <PageHero eyebrow="Community & partners" title="For Businesses & Nonprofits" lead="We work with companies and nonprofits that provide transportation — helping the people who struggle to get around and the local economy that depends on them." />
      <section className="bg-paper">
        <div className="wrap">
          <div className="sec-head"><p className="kicker">Local first</p><h2>Moving Cape Cod&apos;s people and businesses</h2>
            <p>Strong local focus: supporting Falmouth and Woods Hole businesses, their workers and customers, and residents who need affordable, dependable rides.</p><div className="rule"><i /></div></div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {OFFERS.map((o) => (<div key={o.t} className="feat" style={{ padding: 24 }}><h3>{o.t}</h3><p className="mt-2">{o.d}</p></div>))}
          </div>
        </div>
      </section>
      <section className="bg-cream">
        <div className="wrap grid gap-10 lg:grid-cols-[.9fr_1.1fr] items-start">
          <div>
            <img src="/img/community.webp" alt="Local workers boarding a shuttle van" className="rounded-[22px] border border-line w-full" />
            <p className="mt-4 text-muted">Tell us about your organization and what your people need. We&apos;ll follow up to talk through schedules, locations and pricing. We don&apos;t list partners publicly without their permission.</p>
          </div>
          <div className="card">
            <h2 className="text-3xl">Partner inquiry</h2>
            <p className="mt-2 mb-5 text-muted">No commitment — just the start of a conversation.</p>
            <ContactForm kind="partner" />
          </div>
        </div>
      </section>
    </>
  );
}
