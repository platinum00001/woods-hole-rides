import type { Metadata } from "next";
import Link from "next/link";
import { Placeholder } from "@/components/Placeholder";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: "Contact",
  description: `Contact ${siteConfig.businessName} or request a ride online.`,
};

export default function ContactPage() {
  return (
    <section className="page narrow">
      <p className="eyebrow">Contact</p>
      <h1>Call, email, or send the trip.</h1>
      <p className="lede">
        The booking form is the fastest way to ask for a ride. Phone and email below are placeholders until the owner
        fills them in.
      </p>
      <dl className="contact-list">
        <div>
          <dt>Phone</dt>
          <dd>
            <Placeholder value={siteConfig.phoneDisplay} />
          </dd>
        </div>
        <div>
          <dt>Email</dt>
          <dd>
            <Placeholder value={siteConfig.emailDisplay} />
          </dd>
        </div>
        <div>
          <dt>Rates</dt>
          <dd>{siteConfig.rates.heading}</dd>
        </div>
        <div>
          <dt>Base</dt>
          <dd>Dispatch is based in Falmouth. We pick up at the address you give us.</dd>
        </div>
      </dl>
      <h2>Where we drive</h2>
      <ul className="plain-list">
        {siteConfig.serviceHighlights.map((item) => (
          <li key={item.title}>
            <strong>{item.title}.</strong> {item.detail}
          </li>
        ))}
        <li>
          <strong>Also:</strong> {siteConfig.alsoServing.join(", ")}.
        </li>
      </ul>
      <p>
        <Link className="btn btn-primary" href="/book">
          Book a Ride
        </Link>
      </p>
    </section>
  );
}
