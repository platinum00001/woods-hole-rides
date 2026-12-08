// ─────────────────────────────────────────────────────────────────────────────
// Woods Hole Valet & Transport Co. — ONE place for business details.
// Anything marked PLACEHOLDER must be confirmed by the owner before launch.
// Never put secrets here: this file ships to the browser.
// ─────────────────────────────────────────────────────────────────────────────

export const SITE = {
  name: "Woods Hole Valet & Transport Co.",
  shortName: "Woods Hole Valet",
  tagline: "Kind, reliable valet and rides for Woods Hole, Falmouth and Cape Cod.",
  url: process.env.NEXT_PUBLIC_SITE_URL || "https://woods-hole-valet.vercel.app",
  town: "Woods Hole",
  region: "MA",
  postal: "02543",
  // PLACEHOLDER: no phone number yet. Leave null to hide the call buttons.
  phone: null as string | null,
  // PLACEHOLDER: catch-all lead inbox; change once the real address exists.
  email: "hello@woodsholevalet.com",
  emailIsPlaceholder: true,
  // Scheduling: bookings are accepted around the clock, in advance.
  hours: "Scheduling 24 hours a day, 7 days a week · advance booking available",
  timezone: "America/New_York",
};

// Advance-booking discount. PLACEHOLDER percentage — set the real number before launch.
export const ADVANCE_DISCOUNT_PCT: number | null = null; // e.g. 10 → shows "10% off"
export const ADVANCE_DISCOUNT_IS_PLACEHOLDER = true;
export const ADVANCE_HOURS = 24;
export const discountLabel = () =>
  ADVANCE_DISCOUNT_PCT != null ? `${ADVANCE_DISCOUNT_PCT}% off` : "X% off";

// PLACEHOLDER pricing: no prices are published until the owner sets them.
export const PRICING_NOTE =
  "Pricing is being finalized. We confirm your price before your booking is confirmed — no surprises.";

export type LocationInfo = {
  id: string; name: string; address: string | null; placeholder: boolean; note: string;
  mapQuery: string | null;
};
export const LOCATIONS: LocationInfo[] = [
  {
    id: "siren-hobham",
    name: "Siren Hobham",
    address: null, // PLACEHOLDER: address to be confirmed
    placeholder: true,
    note: "Our Woods Hole meeting point (name and address are placeholders until confirmed).",
    mapQuery: null,
  },
  {
    id: "ferry-terminal",
    name: "Woods Hole Ferry Terminal",
    address: "1 Railroad Ave, Woods Hole, MA 02543",
    placeholder: false,
    note: "We meet you curbside at the Steamship Authority terminal before your sailing and when you return.",
    mapQuery: "1 Railroad Ave, Woods Hole, MA 02543",
  },
];

export const SERVICE_TYPES = [
  { id: "ferry_valet", label: "Ferry Valet", short: "Ferry valet", area: "Woods Hole only" },
  { id: "airport", label: "Airport Transfer", short: "Airport", area: "Logan (BOS), Providence T.F. Green (PVD) and others" },
  { id: "bus", label: "Bus Station", short: "Bus station", area: "Falmouth & Woods Hole bus stops and terminals" },
  { id: "local", label: "Local Ride", short: "Local ride", area: "Falmouth, Woods Hole and across Cape Cod" },
] as const;
export type ServiceType = (typeof SERVICE_TYPES)[number]["id"];

export const STATUSES = [
  { id: "requested", label: "Requested" },
  { id: "confirmed", label: "Confirmed" },
  { id: "parked", label: "Parked" },
  { id: "out_for_delivery", label: "Out for delivery" },
  { id: "completed", label: "Completed" },
  { id: "cancelled", label: "Cancelled" },
] as const;

// Social links: TODO — handles not reserved yet. Never invent accounts.
export const SOCIAL: { label: string; href: string }[] = [];

// Google sign-in button shows only when the provider is turned on in Supabase.
export const GOOGLE_ENABLED = process.env.NEXT_PUBLIC_GOOGLE_AUTH === "on";

export const OUR_SITES = [
  { name: "Cape Island Café", href: "https://capeislandcafe.com" },
  { name: "Health & Wellness Maps", href: "https://healthandwellnessmaps.com" },
  { name: "Root to Rise", href: "https://roottorisema.org" },
  { name: "Clubs for Love", href: "https://clubsforlove.com" },
  { name: "Woods Hole Landscape Co.", href: "https://platinum00001.github.io/woods-hole-landscape/" },
  { name: "Bourne Breakfast Club", href: "https://bourne-breakfast-club.vercel.app" },
  { name: "All our sites", href: "https://platinum00001.github.io/sites-hub/" },
];

export const NOT_AFFILIATED =
  "Woods Hole Valet & Transport Co. is an independent local business and is not affiliated with, endorsed by, or operated by the Woods Hole, Martha's Vineyard and Nantucket Steamship Authority, Massport, or any airport or bus line.";
