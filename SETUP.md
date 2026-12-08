# Setup guide — Woods Hole Valet & Transport Co.

Live site: https://woods-hole-valet.vercel.app (Vercel project `woods-hole-valet`, team `platinumlimollc-8104`)
Repo: https://github.com/platinum00001/woods-hole-rides
Supabase project: **james-sites** (`oiousqgzqcjanikglkxl`), schema **`woodshole_valet`** only.

## 1. Environment variables (Vercel → Project → Settings → Environment Variables)
| Name | Value | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://oiousqgzqcjanikglkxl.supabase.co` | set (Production) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `sb_publishable_…` (publishable key) | set (Production). Never use a service-role key here. |
| `NEXT_PUBLIC_GOOGLE_AUTH` | `on` | optional, only after Google is enabled in Supabase |
| `NEXT_PUBLIC_SITE_URL` | `https://your-domain` | optional, for SEO tags after a custom domain |

No server-only secret is needed: the edge function gets `SUPABASE_DB_URL` and the keys from Supabase automatically.

## 2. Database: schema, RLS and how data access works
- Migrations: `supabase/migrations/001_woodshole_valet.sql`, `002_customer_email.sql` (already applied).
- Tables: `profiles`, `bookings`, `contact_messages` (kind `contact` or `partner`), `admins`. (Vehicle details are stored on each booking; no separate vehicles table yet.)
- RLS on every table: customers see/edit only their own bookings; admins (rows in `woodshole_valet.admins`) see and update all;
  the public can only **insert** contact/partner messages. A trigger (`bookings_guard`) stops customers changing status (except cancel),
  owner, admin notes or demo flags, locks edits once a booking is parked/out for delivery/completed, and computes `advance_discount`
  (`pickup_at >= created_at + 24h`). `updated_at` triggers live inside the schema.
- **Data API:** the `woodshole_valet` schema is *not* in the project's exposed schemas, so the browser never queries it directly.
  Instead the site calls the edge function **`woodshole-valet-api`** (`supabase/functions/woodshole-valet-api/index.ts`, `verify_jwt=false`).
  It verifies the caller's access token with Supabase Auth on every request, then runs each query in a transaction as
  `anon` or `authenticated` with the caller's JWT claims — exactly like PostgREST — so the RLS policies above decide access.
  **No dashboard change is required.** (Optional alternative: add `woodshole_valet` to Settings → API → Exposed schemas; not needed.)
- Tests: `tests/rls.test.sql` (13 checks as anon / member A / member B / admin; rolls itself back), `tests/e2e.py` (live browser test).

## 3. Auth settings you must change in the Supabase dashboard
1. **Redirect URLs** — Authentication → URL Configuration → *Redirect URLs* → add:
   - `https://woods-hole-valet.vercel.app/**`
   - (later) `https://woodsholevalet.com/**` and `https://www.woodsholevalet.com/**`
   Do **not** change the Site URL (other sites share this project). Until this is added, magic links and confirmation links
   will land on the project's Site URL instead of this site. Email + password sign-in already works without it.
2. **Email confirmation is ON** for this project (`mailer_autoconfirm=false`): new customers must click the email link before signing in.
3. **Custom SMTP is strongly recommended before launch.** The built-in Supabase mailer is rate-limited (our live sign-up test hit
   "email rate limit exceeded"). Set up Resend (free tier) → Authentication → Emails → SMTP Settings, using a sender on your domain.
4. **Google sign-in (optional):** Google Cloud Console → OAuth client (Web) → Authorized redirect URI
   `https://oiousqgzqcjanikglkxl.supabase.co/auth/v1/callback`; paste the client ID/secret into Supabase → Auth → Providers → Google;
   then set `NEXT_PUBLIC_GOOGLE_AUTH=on` in Vercel and redeploy. Facebook works the same way (data-deletion URL: `/privacy#data-deletion`).

## 4. Make yourself (or staff) an admin
Your existing login **jamessweetci@gmail.com** is already in `woodshole_valet.admins` (it works once that account's email is confirmed).
To add someone else (they must have signed up first), run in the SQL editor:
```sql
insert into woodshole_valet.admins (user_id, email)
select id, email from auth.users where lower(email) = lower('someone@example.com')
on conflict do nothing;
```
Remove: `delete from woodshole_valet.admins where email = 'someone@example.com';`  Then open `/admin`.

## 5. Demo data
A demo customer (`whv-demo-7k3q@mailinator.com`, password in `DEMO-LOGIN.txt` on the build box, not in git) owns 4 demo bookings
(`is_demo = true`). Re-seed with `supabase/seed.sql`. Remove before launch:
```sql
delete from woodshole_valet.bookings where is_demo;
delete from auth.users where email = 'whv-demo-7k3q@mailinator.com';
```

## 6. Deploys and connecting GitHub to Vercel
Deployed with the Vercel CLI: `npx vercel deploy --prod --scope platinumlimollc-8104`.
For automatic deploys on every push: Vercel → Account Settings → Authentication → Login Connections → connect GitHub, then
Project `woods-hole-valet` → Settings → Git → Connect repository `platinum00001/woods-hole-rides` (branch `main`).
After that, edits to `lib/config.ts` on GitHub go live automatically.

## 7. Business details to fill in (`lib/config.ts`)
Phone number · real contact email · Siren Hobham (placeholder name and address) · `ADVANCE_DISCOUNT_PCT` (shows "X% off" until set) ·
pricing · social links (handles not reserved yet). Then commit and redeploy.

## 8. Custom domain (checked by RDAP on 2026-12-08)
Available (not registered): **woodsholevalet.com** (recommended), falmouthvalet.com, woodsholerides.com, woodsholetransport.com, woodsholevalet.net.
Taken: capecodvalet.com. After buying: Vercel → Project → Settings → Domains → add `woodsholevalet.com` and `www`;
at the registrar add `A @ 76.76.21.21` and `CNAME www cname.vercel-dns.com`. Add the redirect URLs above, set `NEXT_PUBLIC_SITE_URL`,
and add the domain to the CORS list at the top of the edge function (woodsholevalet.com and falmouthvalet.com are already allowed).

## 9. Free email on the domain
Use ImprovMX or Cloudflare Email Routing to forward `hello@woodsholevalet.com` (and a catch-all for leads) to your Gmail,
then Gmail → Settings → Accounts → *Send mail as* to reply from it. Update `SITE.email` in `lib/config.ts`.
Note: contact and partner messages are saved to the database and shown in `/admin`; they are not emailed yet (add Resend later).

## 10. Payments later (Square)
Square Online checkout links or the Square Web Payments SDK can be added once prices are set: create items/links in the Square
dashboard, then add a "Pay" button per confirmed booking (an edge function would create a Square payment link server-side with a
Square access token stored as a Supabase secret — never in the browser).

## 11. Licensing and insurance (owner to confirm — not legal advice)
Carrying passengers for hire in Massachusetts may require local livery/limousine licensing (Town of Falmouth), compliance with
Massachusetts DPU / TNC rules depending on how rides are dispatched, and a **Massport ground-transportation permit** for pickups at
Logan Airport. Valet and parking may need town permits, garage-keepers liability coverage and commercial auto insurance.
Confirm all of this with the town, the state and an insurance agent before launch. Nothing about licensing or insurance is claimed on the public site.

## 12. Social handles (checked 2026-12-08)
X: @WoodsHoleValet, @WHValet, @FalmouthValet and @WoodsHoleRides all appear unclaimed. Facebook/Instagram not checked (login walls). No accounts were created.
