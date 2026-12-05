import Link from "next/link";
import { siteConfig } from "@/config/site";
import { Placeholder } from "@/components/Placeholder";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="footer-grid">
        <div>
          <p className="footer-name">{siteConfig.businessName}</p>
          <p>One local car for Falmouth, Woods Hole, and the ferry.</p>
        </div>
        <div>
          <p className="footer-label">Phone</p>
          <p>
            <Placeholder value={siteConfig.phoneDisplay} light />
          </p>
          <p className="footer-label">Email</p>
          <p>
            <Placeholder value={siteConfig.emailDisplay} light />
          </p>
        </div>
        <div>
          <p className="footer-label">Pages</p>
          <p>
            <Link href="/book">Book a Ride</Link>
          </p>
          <p>
            <Link href="/about">About</Link>
          </p>
          <p>
            <Link href="/contact">Contact</Link>
          </p>
        </div>
      </div>
      <p className="footer-note">Dispatch is based in Falmouth. Fares are confirmed with the time — {siteConfig.rates.heading.toLowerCase()}.</p>
    </footer>
  );
}
