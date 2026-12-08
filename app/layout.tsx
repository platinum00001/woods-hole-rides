import type { Metadata, Viewport } from "next";
import { Barlow, Barlow_Condensed, Libre_Baskerville } from "next/font/google";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { SITE, LOCATIONS } from "@/lib/config";

const barlow = Barlow({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-barlow", display: "swap" });
const cond = Barlow_Condensed({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-barlow-cond", display: "swap" });
const libre = Libre_Baskerville({ subsets: ["latin"], weight: ["400", "700"], style: ["normal", "italic"], variable: "--font-libre", display: "swap" });

const description =
  "Ferry valet at the Woods Hole terminal, plus affordable, reliable rides to Logan and Providence airports, bus stations and around Falmouth and Cape Cod. Book 24/7, in advance.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: `${SITE.name} | Ferry Valet & Rides in Woods Hole and Falmouth`, template: `%s | ${SITE.shortName}` },
  description,
  keywords: ["Woods Hole valet", "Woods Hole ferry parking", "Falmouth car service", "Martha's Vineyard ferry valet", "Logan airport ride Falmouth", "Cape Cod accessible rides"],
  alternates: { canonical: "/" },
  openGraph: { type: "website", siteName: SITE.name, title: SITE.name, description, url: "/", images: [{ url: "/og.jpg", width: 1200, height: 630, alt: SITE.name }] },
  twitter: { card: "summary_large_image", title: SITE.name, description, images: ["/og.jpg"] },
  icons: { icon: "/favicon.png", apple: "/apple-touch-icon.png" },
};
export const viewport: Viewport = { themeColor: "#1b1e23", width: "device-width", initialScale: 1 };

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "LocalBusiness",
  "@id": `${SITE.url}/#business`,
  name: SITE.name,
  description,
  url: SITE.url,
  image: `${SITE.url}/og.jpg`,
  logo: `${SITE.url}/img/logo.png`,
  ...(SITE.phone ? { telephone: SITE.phone } : {}),
  address: { "@type": "PostalAddress", addressLocality: "Woods Hole", addressRegion: "MA", postalCode: "02543", addressCountry: "US" },
  areaServed: ["Woods Hole, MA", "Falmouth, MA", "Cape Cod, MA"].map((n) => ({ "@type": "Place", name: n })),
  openingHoursSpecification: [{ "@type": "OpeningHoursSpecification", dayOfWeek: ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"], opens: "00:00", closes: "23:59" }],
  hasOfferCatalog: { "@type": "OfferCatalog", name: "Services", itemListElement: ["Ferry valet parking", "Airport transfers", "Bus station rides", "Local rides", "Secure parking"].map((s) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name: s } })) },
  location: LOCATIONS.filter((l) => l.address).map((l) => ({ "@type": "Place", name: l.name, address: l.address })),
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${barlow.variable} ${cond.variable} ${libre.variable}`}>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <Header />
        <main id="main">{children}</main>
        <Footer />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      </body>
    </html>
  );
}
