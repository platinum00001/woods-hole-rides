# Woods Hole Valet & Transport Co.

Website and booking app for a Woods Hole / Falmouth, MA valet and transport service:
ferry valet at the Woods Hole terminal, return delivery timed to your ferry, secure parking,
airport transfers (Logan, T.F. Green), bus-station rides and local rides around Cape Cod —
with a focus on affordable, accessible transportation and on local businesses and nonprofits.

**Live:** https://woods-hole-valet.vercel.app · **Repo:** https://github.com/platinum00001/woods-hole-rides

## Features
- Public site styled after capeislandcafe.com (Libre Baskerville / Barlow / Barlow Condensed; charcoal, navy, sun-yellow, gold, cream).
- Pages: Home (services, how it works, accessibility & affordability, community & partners, locations + map, about, FAQ, contact form),
  `/accessibility`, `/partners` (partner inquiry form), `/login`, `/dashboard`, `/admin`, `/privacy` (with `#data-deletion`), `/terms`, 404.
- Accounts: email + password (with reset) and email magic link via Supabase Auth. Google button appears only when `NEXT_PUBLIC_GOOGLE_AUTH=on`.
- Dashboard: create / view / edit / cancel bookings. Service selector (Ferry Valet / Airport Transfer / Bus Station / Local Ride) with
  conditional fields (vehicle + second-key notes + sailings for valet; passengers, bags, accessibility needs and flight number for rides).
  Bookings made 24+ hours before pickup are flagged `advance_discount` automatically (computed in the database).
- Statuses: requested → confirmed → parked → out for delivery → completed, or cancelled. Customers can edit or cancel only while requested/confirmed.
- `/admin`: all bookings with filters (status, service, date range, search, advance-only), inline status changes, and contact/partner messages.
- SEO: metadata, Open Graph/Twitter image, LocalBusiness JSON-LD, `sitemap.xml`, `robots.txt`, web manifest.

## Business details & placeholders
Everything a business owner must confirm lives in **`lib/config.ts`**: phone (unset), email (placeholder), Siren Hobham location
(PLACEHOLDER name, no address), `ADVANCE_DISCOUNT_PCT` (PLACEHOLDER, shows "X% off"), pricing note, social links (none yet).
No prices, licenses, insurance claims, reviews or staff names are published. The site states it is not affiliated with the Steamship Authority.

## Stack
Next.js 15 (App Router) + TypeScript + Tailwind CSS v4 + `@supabase/supabase-js` (client-side auth, PKCE).
Data lives in the `woodshole_valet` schema of the shared Supabase project and is reached through the
`woodshole-valet-api` edge function (see SETUP.md for why and how RLS is still enforced).

```
app/            pages (App Router)       components/   header, footer, forms, booking form
lib/config.ts   business details         lib/supabase.ts  auth client + API helper
supabase/       migrations, edge function, seed.sql
tests/          e2e.py (live Playwright), rls.test.sql, check-secrets.mjs, shots.py
```

## Develop
```bash
cp .env.example .env.local   # public values only
npm install
npm run dev                  # http://localhost:3000
npm run build && npm run test:paths
```
See **SETUP.md** for Supabase, redirects, admin access, deploys, domains, email and payments.
