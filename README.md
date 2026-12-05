# Woods Hole Rides

Marketing site and online booking for **Woods Hole Rides**, a local ride service in Falmouth and Woods Hole, Massachusetts. Customers request a ride; the schedule accepts it only when a vehicle can make the pickup and still reach its next commitment. If the time does not fit, the request is saved as pending and the customer is told we will call.

This site is only for Woods Hole Rides.

## Stack

- Next.js (App Router) and React, TypeScript
- Route Handlers under `src/app/api` for booking and the owner schedule
- Vitest for the availability engine
- Deploys on Vercel with the default Node.js runtime

Phone, email, rates, vehicles, the buffer, and the town-to-town drive times all live in one file: [`src/config/site.ts`](src/config/site.ts). Do not put secrets in that file. It is imported by the browser.

## Run it locally

Node.js 22 or newer.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The booking flow works with no API keys: rides are stored in `data/schedule.json` (gitignored) and email is logged, not sent.

```bash
npm test       # availability engine and storage adapters
npm run build  # production build
npm start      # serve the production build
```

Set `ADMIN_PASSWORD` in `.env.local`, restart, and open `/admin` for the day book.

## What the schedule checks

There is one vehicle until you add another in `src/config/site.ts`. A request is confirmed on the first **active** vehicle that can cover it. Pending and canceled rides do not hold a car.

A confirmed ride occupies the vehicle for:

1. The drive from where the vehicle already is — the previous ride’s drop-off, or Falmouth town center (`scheduling.baseAddress`) when nothing is ahead of it — to the new pickup.
2. The trip from pickup to drop-off.
3. The drive from that drop-off to the next booked pickup, or back to the Falmouth base when nothing follows.
4. A buffer (`scheduling.bufferMinutes`, 15 by default) before the next pickup.

The new pickup is accepted only when the car can arrive from the previous commitment on time **and** still reach the following pickup on time, buffer included. An exact arrival is on time. One minute late is not.

Examples covered by `src/lib/availability.test.ts`:

- An 8:00 AM Falmouth ride (15 minutes, plus 15 minutes back and the 15-minute buffer) is fine ahead of a 9:00 AM Falmouth ride.
- An 8:00 AM Falmouth-to-Boston ride (about 60–75 minutes each way in the estimate table) is saved as pending, not booked, when a 9:00 AM Falmouth ride already exists.
- Adding a second active vehicle makes that Boston ride bookable on vehicle 2.

Saturdays do not block booking. The form asks for the full trip and shows `saturdayNote`, because those times fill up.

When Google Maps is off, drive times come from `scheduling.driveTimeEstimates`. Same-town hops are not zero. An address that matches no town uses `unknownDriveMinutes` (120), so an unknown trip cannot slip between two bookings. Those figures are estimates, and the confirmation says so.

## Placeholders the owner fills in

Edit [`src/config/site.ts`](src/config/site.ts):

| Setting | Replace with |
| --- | --- |
| `phoneDisplay` | The real phone number. It is `PHONE_PLACEHOLDER` today. |
| `emailDisplay` | The public inbox. It is `EMAIL_PLACEHOLDER` today. |
| `rates.heading` / `rates.detail` | Real fares, or leave “Call for a quote”. |
| `scheduling.vehicles` | Another `{ id, name, active: true }` when there is a second car. |
| `scheduling.maxPassengers` | Seats in the actual car (default 6). |
| `scheduling.bufferMinutes` | Turnaround between rides. |
| `scheduling.baseAddress` | Where the car sits when the book is empty. |
| `scheduling.driveTimeEstimates` | Town-to-town minutes, if you disagree with the estimates. |
| `saturdayNote` | Wording for the busy-day note. |

No reviews, street-stand address, or prices are invented. Don’t add them unless they’re real.

## Storage

`src/lib/storage/types.ts` is the adapter. `withLock` is the critical section: read the book, decide, write. A Supabase or Postgres adapter can implement the same methods and hold a transaction (`SELECT … FOR UPDATE` on the vehicle’s rides) inside `withLock`.

| `STORAGE_ADAPTER` | Behavior |
| --- | --- |
| `file` (default locally) | `data/schedule.json`, or `SCHEDULE_FILE`. For one machine in development. |
| `memory` | Lost when the process stops. Useful for tests. |
| `sheets` | Google Sheets. Use this on Vercel. |

If `STORAGE_ADAPTER` is unset and the three Google Sheets variables below are all present, the app uses Sheets. Otherwise it uses the file.

The file adapter is not durable on Vercel. Serverless instances do not share a disk.

Concurrent requests on one process are serialized. The file adapter also takes an exclusive lock file. Sheets uses an in-process queue plus a short lease on a Meta tab, then re-reads before a confirmation is treated as final. If that re-read shows the car can no longer make it, the ride is saved as pending instead of double-booked. Sheets is not a database: two instances can still race, and the owner schedule highlights any connection the car cannot actually drive.

### Google Sheets

1. Create a spreadsheet.
2. In Google Cloud, create a service account with the Sheets API enabled. Create a JSON key.
3. Share the spreadsheet with the service account email as **Editor**.
4. Set the variables below. On first booking or admin load the app creates the tabs if they are missing.

Tabs:

**Rides** — `id`, `vehicle`, `customer`, `phone`, `email`, `pickup`, `dropoff`, `pickup_time`, `trip_minutes`, `block_start`, `block_end`, `status` (`confirmed`, `pending`, or `canceled`), `notes`, `created_at`.

Times are ISO 8601 with the Eastern offset (`2026-06-06T08:00:00-04:00`), not bare UTC, so the sheet is readable. Passengers, luggage, special requests, and whether the drive time was an estimate are in `notes`. The `id` is the customer confirmation code (`WHR-……`).

**Needs Scheduling** — pending requests only: `id`, `customer`, `phone`, `email`, `pickup`, `dropoff`, `pickup_time`, `passengers`, `luggage`, `special_requests`, `notes`, `created_at`. Rebuilt from Rides. Confirming or canceling removes the row.

**Vehicles** — mirrored from `src/config/site.ts` on each locked operation: `id`, `name`, `active`, `home_base`. The config file is the fleet. A row edited only in the sheet is overwritten. Add a car in config and redeploy.

**Meta** — a short lock lease. Leave it alone.

Changing the header row will make the app stop and say which tab doesn’t match, so a renamed column is not silently misread.

## Environment variables

Copy `.env.example` to `.env.local`. On Vercel, set the same names in Project Settings → Environment Variables.

| Variable | Required | Purpose |
| --- | --- | --- |
| `STORAGE_ADAPTER` | No | `file`, `memory`, or `sheets`. See above. |
| `SCHEDULE_FILE` | No | Path for the file adapter. Default `data/schedule.json`. |
| `ADMIN_PASSWORD` | For `/admin` | Owner password. If unset, `/admin` explains that it is unset and does not open. |
| `GOOGLE_MAPS_API_KEY` | No | Distance Matrix. Unset → town estimates. A Maps error also falls back to the table. |
| `GOOGLE_SHEETS_SPREADSHEET_ID` | For Sheets | The id in the spreadsheet URL. |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | For Sheets | Service account client email. |
| `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` | For Sheets | PEM private key. Real newlines or `\n` escapes both work. |
| `SMTP_HOST` | For email | With `SMTP_FROM`, turns on mail. Otherwise notifications are logged and skipped. |
| `SMTP_PORT` | No | Default `587`. |
| `SMTP_SECURE` | No | `true` for implicit TLS (port 465). |
| `SMTP_USER` / `SMTP_PASS` | No | Auth, if the server requires it. |
| `SMTP_FROM` | For email | From address, for example `Woods Hole Rides <rides@example.com>`. |
| `OWNER_NOTIFY_EMAIL` | For the owner alert | Inbox that hears about new, pending, moved, and canceled rides. Customer mail still sends without it. |

Gmail: host `smtp.gmail.com`, port `587`, `SMTP_USER` is the mailbox, `SMTP_PASS` is an [app password](https://support.google.com/accounts/answer/185833), `SMTP_FROM` is that same address.

A failed email does not undo the booking. The ride is already saved.

### Google Maps key

1. In Google Cloud, enable the **Distance Matrix API** (or the legacy Directions/Distance Matrix product your project uses) and billing.
2. Create an API key. Restrict it to that API and, if you can, to your server’s IP. The key is used only on the server. Do not prefix it with `NEXT_PUBLIC_`.
3. Set `GOOGLE_MAPS_API_KEY`.

Typical duration is cached in the process. The confirmation drops the “estimate by town” line when the trip was measured with Maps.

## Owner page

`/admin` is not in the public menu.

- Password from `ADMIN_PASSWORD`. The cookie is httpOnly, SameSite=Lax, and Secure on HTTPS.
- Day-by-day book per vehicle, including the blocked window.
- Pending requests, with confirm, cancel, and reschedule. Confirm and reschedule run the availability check again. A time that does not fit leaves the ride as it was.

## Deploy on Vercel

1. Push this repository and import it in Vercel. Framework preset: **Next.js**. Build command `npm run build`. Install command `npm install`. Node.js 22 or newer (Vercel’s current default is fine).
2. Add environment variables for Production (and Preview, if you want booking there):
   - `STORAGE_ADAPTER=sheets`
   - `GOOGLE_SHEETS_SPREADSHEET_ID`
   - `GOOGLE_SERVICE_ACCOUNT_EMAIL`
   - `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY`
   - `ADMIN_PASSWORD`
   - `GOOGLE_MAPS_API_KEY` when you have it
   - SMTP variables and `OWNER_NOTIFY_EMAIL` when you want mail
3. Deploy. No `vercel.json` is required.
4. Attach the domain in Vercel → Project → Settings → Domains, then point DNS at the records Vercel shows. Do that only after the Sheets service account can edit the spreadsheet, or production bookings will fail.

The file adapter will not keep rides across Vercel instances. Use Sheets before you send customers to the live site.

## API

| Method | Path | What it does |
| --- | --- | --- |
| `POST` | `/api/book` | Validate and either confirm or save a pending request. |
| `GET` | `/api/book/WHR-XXXXXX` | Read that confirmation. |
| `POST` | `/api/admin/login` | Set the owner cookie. |
| `POST` | `/api/admin/logout` | Clear it. |
| `GET` | `/api/admin/session` | Whether the cookie is valid. |
| `GET` | `/api/admin/schedule?date=YYYY-MM-DD` | One day, plus every pending request. |
| `POST` | `/api/admin/rides/:id` | JSON `{ "action": "confirm" \| "cancel" \| "reschedule", "date", "time" }`. |

Booking is limited to 8 requests per 10 minutes per IP on each instance.

## Tests

`npm test` does not need Google, Sheets, or SMTP.

Covered cases include the three scheduling examples, back-to-back rides (exact buffer vs one minute late), rides that cross midnight, invalid calendar dates, impossible clock times, the missing hour at the start of daylight saving time, past pickups, pending and canceled rides not blocking the car, a second vehicle, concurrent requests for one opening, and the Sheets and file adapters.
