import Link from "next/link";
import { SITE, OUR_SITES, NOT_AFFILIATED, SOCIAL } from "@/lib/config";

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <div className="grid gap-8 md:grid-cols-4">
          <div>
            <img src="/img/logo-256.webp" alt="Woods Hole Valet & Transport Co. emblem" width={96} height={96} className="mb-3" />
            <p className="font-serif text-white text-lg">{SITE.name}</p>
            <p className="mt-1">{SITE.tagline}</p>
            <p className="mt-2 text-sm">{SITE.hours}</p>
          </div>
          <div>
            <h4>Services</h4>
            <ul>
              <li><Link href="/#services">Ferry valet (Woods Hole)</Link></li>
              <li><Link href="/#services">Airport transfers</Link></li>
              <li><Link href="/#services">Bus station rides</Link></li>
              <li><Link href="/#services">Local rides</Link></li>
              <li><Link href="/accessibility">Accessibility &amp; affordability</Link></li>
              <li><Link href="/partners">Businesses &amp; nonprofits</Link></li>
            </ul>
          </div>
          <div>
            <h4>Your account</h4>
            <ul>
              <li><Link href="/login">Sign in / create account</Link></li>
              <li><Link href="/dashboard">My bookings</Link></li>
              <li><Link href="/#contact">Contact us</Link></li>
              <li><a href={`mailto:${SITE.email}`}>{SITE.email}</a></li>
              {SITE.phone ? <li><a href={`tel:${SITE.phone}`}>{SITE.phone}</a></li> : null}
              {SOCIAL.map((s) => <li key={s.href}><a href={s.href} rel="noopener">{s.label}</a></li>)}
            </ul>
          </div>
          <div>
            <h4>Our sites</h4>
            <ul>{OUR_SITES.map((s) => <li key={s.href}><a href={s.href} rel="noopener">{s.name}</a></li>)}</ul>
          </div>
        </div>
        <p className="mt-10 text-sm text-[#a8a396]">{NOT_AFFILIATED}</p>
        <div className="foot-bottom">
          <span>© {new Date().getFullYear()} {SITE.name} · Woods Hole &amp; Falmouth, Massachusetts</span>
          <span><Link href="/privacy">Privacy</Link> · <Link href="/terms">Terms</Link> · <Link href="/admin">Team</Link></span>
        </div>
      </div>
    </footer>
  );
}
