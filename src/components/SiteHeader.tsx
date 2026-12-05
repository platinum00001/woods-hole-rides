import Link from "next/link";
import { siteConfig } from "@/config/site";

export function SiteHeader() {
  return (
    <header className="site-header">
      <Link className="brand" href="/">
        <span className="brand-mark" aria-hidden="true">
          WH
        </span>
        <span className="brand-text">
          <strong>{siteConfig.businessName}</strong>
          <small>Falmouth & Woods Hole</small>
        </span>
      </Link>
      <nav className="site-nav" aria-label="Primary">
        <Link href="/about">About</Link>
        <Link href="/contact">Contact</Link>
        <Link className="btn btn-primary" href="/book">
          Book a Ride
        </Link>
      </nav>
    </header>
  );
}
