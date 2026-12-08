import type { Metadata } from "next";
import Link from "next/link";
import PageHero from "@/components/PageHero";
import { discountLabel, ADVANCE_DISCOUNT_IS_PLACEHOLDER, PRICING_NOTE } from "@/lib/config";

export const metadata: Metadata = {
  title: "Accessibility & Affordability",
  description: "Affordable, reliable, accessible rides for Falmouth, Woods Hole and Cape Cod residents and workers facing rising transportation costs.",
  alternates: { canonical: "/accessibility" },
};

export default function Accessibility() {
  return (
    <>
      <PageHero eyebrow="Accessibility & affordability" title="Reliable rides, fair prices, no one left at the curb." lead="Rising costs and long distances make getting around the Cape harder every year. We want to make it easier." />
      <section className="bg-paper">
        <div className="wrap grid gap-10 lg:grid-cols-2 items-start">
          <div className="prose-page">
            <h2 className="!mt-0">Why this matters</h2>
            <p>For many Cape Cod residents and workers, transportation is the difference between keeping a job and losing it, making an appointment or missing it, getting groceries or going without. Cars, fuel, insurance and parking all cost more, and public options don&apos;t always reach where or when people need them.</p>
            <p>We&apos;re a local service focused on economy and accessibility: dependable rides at fair, clearly stated prices, from people who take the time to help.</p>
            <h2>How we keep rides affordable</h2>
            <ul>
              <li><b>Book ahead and save.</b> Bookings made 24+ hours before pickup are automatically flagged for our advance-booking discount ({discountLabel()}{ADVANCE_DISCOUNT_IS_PLACEHOLDER ? " — exact amount coming soon" : ""}).</li>
              <li><b>Clear prices up front.</b> {PRICING_NOTE}</li>
              <li><b>Scheduling any time.</b> Book 24 hours a day, 7 days a week — early shifts and late arrivals included.</li>
              <li><b>Working with local organizations.</b> We work with businesses and nonprofits that provide transportation for their employees, clients and communities. <Link href="/partners">Learn more</Link>.</li>
            </ul>
            <h2>Accessibility</h2>
            <ul>
              <li>Tell us about wheelchairs, walkers, canes or other mobility aids when you book — there&apos;s a field for it.</li>
              <li>Ask for help with bags, extra boarding time, or a quiet ride.</li>
              <li>We&apos;ll confirm exactly what we can accommodate before your ride, so there are no surprises at the curb.</li>
              <li>This website is built to work with screen readers, keyboards and phones. If anything is hard to use, please tell us.</li>
            </ul>
          </div>
          <div className="grid gap-6">
            <img src="/img/local.webp" alt="A driver helping a rider with a walker into an accessible van" className="rounded-[22px] border border-line w-full" />
            <div className="card">
              <h3 className="text-2xl">Need a ride?</h3>
              <p className="mt-2 text-muted">Create a free account and request a local ride, a bus-station run or an airport transfer.</p>
              <div className="flex flex-wrap gap-3 mt-4"><Link className="btn btn-order" href="/dashboard#new">Book a ride</Link><Link className="btn btn-ghost" href="/#contact">Ask a question</Link></div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
