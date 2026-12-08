"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

const LINKS = [
  { href: "/#services", label: "Services" },
    { href: "/accessibility", label: "Accessibility" },
  { href: "/partners", label: "Partners" },
  { href: "/#locations", label: "Locations" },
    { href: "/#contact", label: "Contact" },
];

export default function Header() {
  const [open, setOpen] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const path = usePathname();
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => { document.body.style.overflow = open ? "hidden" : ""; }, [open]);
  useEffect(() => {
    const sb = supabase();
    sb.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSignedIn(!!s));
    return () => data.subscription.unsubscribe();
  }, []);
  return (
    <header className="site-header">
      <div className="wrap">
        <Link className="brand" href="/" aria-label="Woods Hole Valet & Transport Co. home">
          <img src="/img/logo-256.webp" alt="" width={52} height={52} />
          <span><b>WOODS HOLE</b><i>Valet &amp; Transport Co.</i></span>
        </Link>
        <Link className="btn btn-order header-cta-mobile" href="/dashboard">Book</Link>
        <button className="burger" type="button" aria-controls="site-nav" aria-expanded={open} aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen(!open)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">{open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}</svg>
        </button>
        <nav className={`nav ${open ? "open" : ""}`} id="site-nav" aria-label="Main">
          <ul>
            {LINKS.map((l) => (
              <li key={l.href}><Link className="navlink" href={l.href} aria-current={path === l.href ? "page" : undefined} onClick={() => setOpen(false)}>{l.label}</Link></li>
            ))}
            <li><Link className="navlink" href={signedIn ? "/dashboard" : "/login"}>{signedIn ? "My bookings" : "Sign in"}</Link></li>
          </ul>
          <Link className="btn btn-order" href="/dashboard#new">Book a ride</Link>
        </nav>
      </div>
    </header>
  );
}
