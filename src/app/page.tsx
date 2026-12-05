import Link from "next/link";
import { Placeholder } from "@/components/Placeholder";
import { siteConfig } from "@/config/site";

export default function HomePage() {
  const { scheduling } = siteConfig;
  return (
    <>
      <section className="hero" data-testid="home-hero">
        <div className="hero-copy">
          <p className="eyebrow">Falmouth · Woods Hole · Cape Cod</p>
          <h1>Make the boat. Make it home.</h1>
          <p className="lede">
            {siteConfig.businessName} is a local car for the village, the Steamship Authority terminal, and Cape
            airports. Boston and Logan are by request, when the day is open.
          </p>
          <div className="hero-actions">
            <Link className="btn btn-primary btn-large" href="/book">
              Book a Ride
            </Link>
            <a className="btn btn-ghost" href="#service-area">
              Service area
            </a>
          </div>
        </div>
        <aside className="hero-card">
          <FerryMark />
          <p className="card-kicker">The usual runs</p>
          <ul className="run-list">
            <li>
              <strong>Woods Hole</strong>
              <span>Steamship Authority ferry terminal</span>
            </li>
            <li>
              <strong>Falmouth</strong>
              <span>Door to door, across town</span>
            </li>
            <li>
              <strong>Logan</strong>
              <span>Long distance, only if the car is free</span>
            </li>
          </ul>
        </aside>
      </section>

      <p className="town-row" aria-label="Towns we drive">
        <span>Falmouth</span>
        <span>Woods Hole</span>
        {siteConfig.alsoServing.map((town) => (
          <span key={town}>{town}</span>
        ))}
      </p>

      <section className="section" id="service-area">
        <div className="section-head">
          <p className="eyebrow">Service area</p>
          <h2>From the ferry dock to the places people actually need to be.</h2>
        </div>
        <div className="card-grid">
          {siteConfig.serviceHighlights.map((item) => (
            <article className="info-card" key={item.title}>
              <h3>{item.title}</h3>
              <p>{item.detail}</p>
            </article>
          ))}
        </div>
        <p className="aside-note">
          Nearby towns on the estimate map — {siteConfig.alsoServing.join(", ")} — are welcome too. Anywhere else is
          by request.
        </p>
      </section>

      <section className="section section-split">
        <div>
          <p className="eyebrow">How a booking works</p>
          <h2>Tell us the whole trip. We’ll tell you if the car can make it.</h2>
        </div>
        <ol className="steps">
          <li>
            <span>01</span>
            <div>
              <h3>Everything up front</h3>
              <p>Name, phone, email, both addresses, date and time, passengers, bags, and anything we should know.</p>
            </div>
          </li>
          <li>
            <span>02</span>
            <div>
              <h3>One car, checked honestly</h3>
              <p>
                We count the drive to your pickup, the trip itself, the drive to the next stop, and a{" "}
                {scheduling.bufferMinutes}-minute buffer.{" "}
                {scheduling.vehicles.filter((vehicle) => vehicle.active).length === 1
                  ? "There is one vehicle on the schedule today."
                  : `There are ${scheduling.vehicles.filter((vehicle) => vehicle.active).length} vehicles on the schedule today.`}
              </p>
            </div>
          </li>
          <li>
            <span>03</span>
            <div>
              <h3>A yes, or a callback</h3>
              <p>
                If it fits, you’re confirmed. If it doesn’t, we save the request and contact you with the closest time
                that works.
              </p>
            </div>
          </li>
        </ol>
      </section>

      <section className="section rates" id="rates">
        <p className="eyebrow">Rates</p>
        <h2>{siteConfig.rates.heading}</h2>
        <p className="lede">{siteConfig.rates.detail}</p>
        <p className="rate-contact">
          <Placeholder value={siteConfig.phoneDisplay} />
          <Placeholder value={siteConfig.emailDisplay} />
        </p>
      </section>

      <section className="saturday">
        <div>
          <p className="eyebrow">Saturdays</p>
          <h2>Saturday times fill fast.</h2>
          <p>{siteConfig.saturdayNote}</p>
          <Link className="btn btn-primary" href="/book">
            Book a Ride
          </Link>
        </div>
      </section>
    </>
  );
}

function FerryMark() {
  return (
    <svg className="ferry" viewBox="0 0 280 92" role="img" aria-label="A small ferry on the water">
      <path d="M8 70h264" stroke="#C4A574" strokeWidth="1.4" />
      <path
        d="M16 70c18 14 36 14 54 0s36-14 54 0 36 14 54 0 36-14 54 0 28 12 36 8"
        fill="none"
        stroke="#7FB2AC"
        strokeWidth="2"
      />
      <path d="M78 70l16-28h92l18 28H78z" fill="#FBF7F1" />
      <path d="M112 48h8v22h-8z" fill="#C4A574" />
      <path d="M120 50l34 8-34 8V50z" fill="#1F6F68" />
      <rect x="150" y="56" width="22" height="8" rx="1" fill="#173044" opacity="0.85" />
    </svg>
  );
}
