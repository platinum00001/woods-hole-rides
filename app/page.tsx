import Link from "next/link";
import ContactForm from "@/components/ContactForm";
import FareEstimator from "@/components/FareEstimator";
import { SITE, LOCATIONS, NOT_AFFILIATED, PRICING_NOTE, discountLabel, ADVANCE_DISCOUNT_IS_PLACEHOLDER } from "@/lib/config";

const SERVICES = [
  { img: "/img/valet.webp", title: "Ferry valet drop-off", tag: "Woods Hole only", text: "Meet us curbside at the Woods Hole ferry terminal or our Siren Hobham meeting point. Hand us your keys, catch your boat, and we park your car securely while you're on the Vineyard." },
  { img: "/img/parking.webp", title: "Return delivery & secure parking", tag: "Timed to your ferry", text: "Tell us your return sailing and we'll have your car waiting when your ferry lands. Need parking only? We offer that too — your car stays safe until you're back." },
  { img: "/img/airport.webp", title: "Airport transfers", tag: "Logan · T.F. Green", text: "Rides from Falmouth, Woods Hole and the Upper Cape to Boston Logan, Providence T.F. Green and other airports — and home again. Add your flight number and we'll plan around it." },
  { img: "/img/bus.webp", title: "Bus station rides", tag: "Falmouth & Woods Hole", text: "Getting to or from the bus? We'll take you to the Falmouth bus station or the Woods Hole terminal stop so you make your connection without the stress." },
  { img: "/img/local.webp", title: "Local rides", tag: "Across Cape Cod", text: "Appointments, work, errands, the beach or a night out — reliable, affordable rides around Falmouth, Woods Hole and the rest of the Cape, with room for mobility aids." },
  { img: "/img/community.webp", title: "For businesses & nonprofits", tag: "Employees · customers", text: "We work with local companies and nonprofits that provide transportation — getting employees to shifts and customers or clients where they need to be." },
];

const STEPS = [
  { t: "Create a free account", d: "Sign in with email and a password or a one-time magic link." },
  { t: "Pick your service and times", d: "Ferry valet, airport, bus station or a local ride. Book any time of day — the further ahead, the better." },
  { t: "We confirm", d: "We review your request, confirm the details and price with you, and update your booking status." },
  { t: "Ride or relax", d: "We meet you on time. For valet, we park your car securely and bring it back when your ferry lands." },
];

const FAQ = [
  { q: "Is this the Steamship Authority's parking?", a: "No. We're an independent local business. We meet you at the terminal and take care of your car, but we're not part of the Steamship Authority. You still buy your ferry ticket from them directly." },
  { q: "Where does ferry valet operate?", a: "Ferry valet is exclusive to Woods Hole: the Woods Hole ferry terminal (1 Railroad Ave) and our Siren Hobham meeting point. Airport, bus and local rides reach further across Cape Cod and to Boston and Providence airports." },
  { q: "What if my return ferry is late or I change sailings?", a: "Update the return sailing in your booking, or contact us. We plan around the time your boat actually lands." },
  { q: "Why do you ask about a second set of keys?", a: "Some travelers prefer to leave a spare with us, or keep both. Tell us what you'd like in the keys notes so there are no surprises." },
  { q: "How much does it cost?", a: PRICING_NOTE },
  { q: "Is there a discount for booking ahead?", a: `Yes — bookings made at least 24 hours before pickup are flagged for our advance-booking discount (${discountLabel()}${ADVANCE_DISCOUNT_IS_PLACEHOLDER ? "; the exact amount is being finalized" : ""}).` },
  { q: "Can you help with a wheelchair, walker or other mobility needs?", a: "Tell us exactly what you need when you book — mobility aids, help with bags, extra time. We'll confirm what we can accommodate before your ride." },
  { q: "When can I book?", a: "Scheduling is open 24 hours a day, 7 days a week, and you can book well in advance." },
];

export default function Home() {
  const ferry = LOCATIONS.find((l) => l.id === "ferry-terminal")!;
  return (
    <>
      <section className="hero hero-img" style={{ backgroundImage: "linear-gradient(90deg, rgba(27,30,35,.92) 0%, rgba(27,30,35,.72) 45%, rgba(27,30,35,.25) 100%), url(/img/hero.webp)", padding: 0 }}>
        <div className="wrap inner">
          <div>
            <p className="eyebrow">Woods Hole · Falmouth · Cape Cod</p>
            <h1>Ferry valet &amp; rides, handled with care.</h1>
            <p className="lead">Drop your car at the Woods Hole ferry and we'll have it waiting when you're back. Plus affordable, reliable rides to the airport, the bus and anywhere around town — bookable 24/7, in advance.</p>
            <div className="ctas">
              <Link className="btn btn-order btn-lg" href="/dashboard#new">Book now</Link>
              <a className="btn btn-outline btn-lg" href="#services">See services</a>
            </div>
            <p className="mt-6 text-[#d9d4c8]"><span className="tag">Book 24+ hrs ahead</span> <span className="ml-2">and get {discountLabel()}{ADVANCE_DISCOUNT_IS_PLACEHOLDER ? " (amount coming soon)" : ""}</span></p>
          </div>
          <img className="hero-logo" src="/img/logo.png" alt="Woods Hole Valet & Transport Co. emblem with lighthouse, ferry, car and key" width={320} height={320} />
        </div>
      </section>

      <section id="services" className="bg-paper">
        <div className="wrap">
          <div className="sec-head">
            <p className="kicker">What we do</p>
            <h2>Valet, parking and rides for real life</h2>
            <p>Kind, dependable transportation for ferry travelers, workers, families and neighbors — and for the local businesses and nonprofits that keep the Cape moving.</p>
            <div className="rule"><i /></div>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {SERVICES.map((s) => (
              <article className="feat" key={s.title}>
                <img src={s.img} alt="" loading="lazy" width={900} height={675} />
                <div className="body">
                  <span className="tag self-start mb-2">{s.tag}</span>
                  <h3>{s.title}</h3>
                  <p className="mt-1">{s.text}</p>
                </div>
              </article>
            ))}
          </div>
          <p className="text-center mt-8 text-muted italic">{PRICING_NOTE}</p>
        </div>
      </section>

      <section id="fare-estimate" className="bg-cream" aria-labelledby="fare-estimate-title">
        <div className="wrap">
          <div className="sec-head">
            <p className="kicker">Know before you ride</p>
            <h2 id="fare-estimate-title">Fare estimate</h2>
            <p>Enter your pickup and drop-off address to see an estimated fare for your trip.</p>
            <div className="rule"><i /></div>
          </div>
          <FareEstimator />
        </div>
      </section>

      <section id="how" className="bg-cream">
        <div className="wrap">
          <div className="card grid gap-10 lg:grid-cols-[.8fr_1.2fr] items-center">
            <div className="text-center">
              <p className="kicker">How it works</p>
              <h2 className="text-4xl mt-2">Four easy steps</h2>
              <p className="mt-3 text-muted">Scheduling is open around the clock. Book once and track every status — requested, confirmed, parked, out for delivery, completed.</p>
              <Link className="btn btn-navy mt-6" href="/login">Create your account</Link>
            </div>
            <ol className="steps">
              {STEPS.map((s, i) => (<li key={s.t}><span className="n">{i + 1}</span><div><h3>{s.t}</h3><p>{s.d}</p></div></li>))}
            </ol>
          </div>
        </div>
      </section>

      <section id="affordable" className="bg-paper">
        <div className="wrap grid gap-10 lg:grid-cols-2 items-center">
          <img src="/img/local.webp" alt="A driver helping a rider with a walker into an accessible van" className="rounded-[22px] border border-line w-full" loading="lazy" />
          <div>
            <p className="kicker">Accessibility &amp; affordability</p>
            <h2 className="text-4xl mt-2">Getting around shouldn&apos;t be a barrier</h2>
            <p className="mt-4">Transportation keeps getting more expensive, and on the Cape a missing ride can mean a missed shift, appointment or ferry. We&apos;re building an economical, accessible service for Falmouth and Woods Hole residents and workers — reliable rides at fair prices, with patience and room for mobility needs.</p>
            <ul className="mt-4 grid gap-2 list-disc pl-5 text-[#333b4a]">
              <li>Book ahead and save with our advance-booking discount.</li>
              <li>Tell us about wheelchairs, walkers or other needs when you book.</li>
              <li>Clear prices confirmed before your ride.</li>
            </ul>
            <Link className="btn btn-navy mt-6" href="/accessibility">Accessibility &amp; affordability</Link>
          </div>
        </div>
      </section>

      <section className="bg-cream" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <div className="band">
            <div className="max-w-2xl">
              <p className="kicker" style={{ color: "#fdcb2e" }}>Community &amp; partners</p>
              <h2 className="mt-1">Local businesses and nonprofits: let&apos;s move your people.</h2>
              <p className="mt-2">Employee transport, customer and client rides, guest shuttles — a local partner focused on keeping Cape Cod&apos;s workers, neighbors and economy moving.</p>
            </div>
            <Link className="btn btn-order btn-lg" href="/partners">Partner with us</Link>
          </div>
        </div>
      </section>

      <section id="locations" className="bg-paper">
        <div className="wrap">
          <div className="sec-head">
            <p className="kicker">Locations</p>
            <h2>Where we meet you</h2>
            <p>Ferry valet is exclusive to the Woods Hole area. Rides start anywhere in Falmouth and Woods Hole and reach across Cape Cod and to the airports.</p>
            <div className="rule"><i /></div>
          </div>
          <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
            <div className="grid gap-4">
              {LOCATIONS.map((l) => (
                <div key={l.id} className="feat on-cream" style={{ padding: 22 }}>
                  <h3 className="!normal-case !tracking-normal font-serif !text-xl">{l.name} {l.placeholder ? <span className="tag tag-muted ml-2 align-middle">Placeholder</span> : null}</h3>
                  <p className="mt-1 font-semibold text-navy">{l.address ?? "Address to be confirmed"}</p>
                  <p className="mt-1">{l.note}</p>
                </div>
              ))}
              <p className="text-sm text-muted">{NOT_AFFILIATED}</p>
            </div>
            <iframe title="Map of the Woods Hole ferry terminal" className="w-full min-h-[360px] rounded-[22px] border border-line"
              src={`https://www.google.com/maps?q=${encodeURIComponent(ferry.mapQuery!)}&output=embed`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
          </div>
        </div>
      </section>

      <section id="about" className="bg-cream">
        <div className="wrap grid gap-10 lg:grid-cols-2 items-center">
          <div>
            <p className="kicker">About us</p>
            <h2 className="text-4xl mt-2">A local service with a simple promise</h2>
            <p className="mt-4">{SITE.name} is a Woods Hole and Falmouth company built for the people who live, work and travel here. We take care of your car while you&apos;re on the island, and we get people where they need to go — the ferry, the airport, the bus, work, the doctor, the grocery store.</p>
            <p className="mt-3">We work with companies and nonprofits that provide transportation, so we can support both the individuals who struggle with transportation insecurity and the local businesses that depend on their customers and employees getting there. Kind, reliable, on time — that&apos;s the whole idea.</p>
          </div>
          <img src="/img/community.webp" alt="Local workers boarding a shuttle van on a Cape Cod street" className="rounded-[22px] border border-line w-full" loading="lazy" />
        </div>
      </section>

      <section id="faq" className="bg-paper">
        <div className="wrap max-w-3xl">
          <div className="sec-head"><p className="kicker">FAQ</p><h2>Good questions</h2><div className="rule"><i /></div></div>
          {FAQ.map((f) => (<details className="faq" key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>))}
        </div>
      </section>

      <section id="contact" className="bg-cream">
        <div className="wrap grid gap-10 lg:grid-cols-[.8fr_1.2fr]">
          <div>
            <p className="kicker">Contact</p>
            <h2 className="text-4xl mt-2">Questions? We&apos;re here.</h2>
            <p className="mt-4">Send us a note and we&apos;ll get back to you. For a booking, the fastest way is to <Link href="/dashboard#new" className="font-semibold">book online</Link>.</p>
            <p className="mt-4"><b>Email:</b> <a href={`mailto:${SITE.email}`}>{SITE.email}</a></p>
            {SITE.phone ? <p><b>Phone:</b> <a href={`tel:${SITE.phone}`}>{SITE.phone}</a></p> : <p className="text-muted text-sm mt-1">Phone line coming soon.</p>}
            <p className="mt-2"><b>Scheduling:</b> 24/7, advance booking available</p>
          </div>
          <div className="card"><ContactForm /></div>
        </div>
      </section>
    </>
  );
}
