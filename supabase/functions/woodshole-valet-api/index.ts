// Woods Hole Valet & Transport Co. — data API (Supabase Edge Function "woodshole-valet-api", verify_jwt = false).
// The woodshole_valet schema is NOT exposed to the Data API, so the site talks to this function instead.
// Every query runs inside a transaction with the caller's role and JWT claims set exactly like PostgREST
// does, so the schema's Row Level Security policies are what actually decide access:
//   * the public contact / partner forms run as "anon" (insert-only policy),
//   * signed-in customers run as "authenticated" with their own user id (own bookings only),
//   * admin actions also run as "authenticated"; RLS + woodshole_valet.is_admin() decide what they see.
// The user's access token is verified with Supabase Auth (/auth/v1/user) on every call.
import postgres from "npm:postgres@3.4.5";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2, idle_timeout: 20 });
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

const ALLOWED = [
  /^https:\/\/woods-hole-(valet|rides)(-[a-z0-9-]+)?\.vercel\.app$/,
  /^https:\/\/(www\.)?woodsholevalet\.com$/,
  /^https:\/\/(www\.)?falmouthvalet\.com$/,
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/,
];
function cors(req: Request) {
  const o = req.headers.get("origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ALLOWED.some((r) => r.test(o)) ? o : "https://woods-hole-valet.vercel.app",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

const SERVICES = ["ferry_valet", "airport", "bus", "local"];
const STATUSES = ["requested", "confirmed", "parked", "out_for_delivery", "completed", "cancelled"];
const ORG_TYPES = ["business", "nonprofit", "agency", "other"];
const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

class UserError extends Error {}
const str = (v: unknown, max: number) => {
  if (v == null) return null;
  const s = String(v).trim().slice(0, max);
  return s === "" ? null : s;
};
const int = (v: unknown, lo: number, hi: number, label: string) => {
  if (v === "" || v == null) return null;
  const n = Number(v);
  if (!Number.isInteger(n) || n < lo || n > hi) throw new UserError(`${label} should be a whole number from ${lo} to ${hi}.`);
  return n;
};
const when = (v: unknown, label: string, required: boolean) => {
  if (v === "" || v == null) { if (required) throw new UserError(`Please choose the ${label}.`); return null; }
  const d = new Date(String(v));
  if (isNaN(d.getTime())) throw new UserError(`The ${label} doesn't look like a date and time.`);
  return d.toISOString();
};

function asRole<T>(role: "anon" | "authenticated", claims: Record<string, unknown>, fn: (tx: postgres.TransactionSql) => Promise<T>) {
  return sql.begin(async (tx) => {
    await tx`select set_config('request.jwt.claims', ${JSON.stringify({ ...claims, role })}, true)`;
    await tx.unsafe(role === "anon" ? "set local role anon" : "set local role authenticated");
    return await fn(tx);
  });
}

async function userFromToken(req: Request) {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token || token.startsWith("sb_") || token === ANON_KEY) throw new UserError("Please sign in.");
  const r = await fetch(SUPABASE_URL + "/auth/v1/user", { headers: { apikey: ANON_KEY, authorization: "Bearer " + token } });
  if (!r.ok) throw new UserError("Your session has expired. Please sign in again.");
  const u = await r.json();
  if (!u?.id) throw new UserError("Please sign in again.");
  return { sub: u.id as string, email: (u.email ?? "") as string, aud: "authenticated" };
}

function bookingFields(d: Record<string, any>) {
  const service = SERVICES.includes(d.service_type) ? d.service_type : null;
  if (!service) throw new UserError("Please choose a service.");
  const phone = str(d.phone, 40);
  if (!phone || phone.replace(/\D/g, "").length < 7) throw new UserError("Please add a phone number we can reach you at.");
  const pickup_at = when(d.pickup_at, "pickup date and time", true)!;
  const return_at = when(d.return_at, "return date and time", service === "ferry_valet");
  if (return_at && return_at <= pickup_at) throw new UserError("The return time needs to be after the pickup time.");
  const f = {
    service_type: service,
    pickup_location: str(d.pickup_location, 200),
    pickup_address: str(d.pickup_address, 300),
    pickup_at, return_at,
    return_location: str(d.return_location, 300),
    dropoff_address: str(d.dropoff_address, 300),
    outbound_sailing: str(d.outbound_sailing, 200),
    return_sailing: str(d.return_sailing, 200),
    vehicle_make: str(d.vehicle_make, 60),
    vehicle_model: str(d.vehicle_model, 60),
    vehicle_color: str(d.vehicle_color, 40),
    vehicle_plate: str(d.vehicle_plate, 20),
    keys_notes: str(d.keys_notes, 1000),
    passengers: int(d.passengers, 1, 14, "Passengers"),
    luggage: int(d.luggage, 0, 20, "Bags"),
    accessibility_needs: str(d.accessibility_needs, 500),
    flight_number: str(d.flight_number, 20),
    special_instructions: str(d.special_instructions, 2000),
    phone,
  };
  if (service === "ferry_valet") {
    if (!f.pickup_location) throw new UserError("Please choose where we meet you.");
    if (!f.vehicle_make || !f.vehicle_model) throw new UserError("Please add your vehicle's make and model.");
    f.passengers = null; f.luggage = null; f.flight_number = null;
  } else {
    if (!f.pickup_address) throw new UserError("Please add the pickup address.");
    if (!f.dropoff_address) throw new UserError("Please add where you're headed.");
    if (!f.passengers) f.passengers = 1;
    f.vehicle_make = f.vehicle_model = f.vehicle_color = f.vehicle_plate = f.keys_notes = null;
    f.outbound_sailing = f.return_sailing = null;
    if (service !== "airport") f.flight_number = null;
  }
  return f;
}

async function handle(req: Request, body: Record<string, any>) {
  const action = String(body.action ?? "");
  const d = (body.data ?? {}) as Record<string, any>;

  if (action === "contact") {
    if (str(body.website_url, 200)) return { ok: true }; // honeypot
    if (typeof body.t === "number" && Date.now() - body.t < 2000) return { ok: true };
    const kind = d.kind === "partner" ? "partner" : "contact";
    const name = str(d.name, 120), email = str(d.email, 200), phone = str(d.phone, 40), message = str(d.message, 4000);
    if (!name || !message) throw new UserError("Please add your name and a message.");
    if (!email && !phone) throw new UserError("Please add an email or phone so we can reply.");
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new UserError("That email address doesn't look right.");
    await asRole("anon", {}, (tx) => tx`insert into woodshole_valet.contact_messages
      (kind, name, email, phone, organization, org_type, topic, message)
      values (${kind}, ${name}, ${email}, ${phone}, ${str(d.organization, 160)},
        ${ORG_TYPES.includes(d.org_type) ? d.org_type : null}, ${str(d.topic, 120)}, ${message})`);
    return { ok: true };
  }

  const u = await userFromToken(req);
  const run = <T>(fn: (tx: postgres.TransactionSql) => Promise<T>) => asRole("authenticated", u, fn);

  switch (action) {
    case "me": {
      return await run(async (tx) => {
        const [{ admin }] = await tx`select woodshole_valet.is_admin() as admin`;
        const [profile] = await tx`select full_name, phone from woodshole_valet.profiles where id = ${u.sub}`;
        return { ok: true, user: { id: u.sub, email: u.email }, is_admin: admin, profile: profile ?? null };
      });
    }
    case "profile_save": {
      await run((tx) => tx`insert into woodshole_valet.profiles (id, full_name, phone) values (${u.sub}, ${str(d.full_name, 120)}, ${str(d.phone, 40)})
        on conflict (id) do update set full_name = excluded.full_name, phone = excluded.phone`);
      return { ok: true };
    }
    case "bookings_list": {
      const rows = await run((tx) => tx`select * from woodshole_valet.bookings where user_id = ${u.sub} order by pickup_at desc limit 200`);
      return { ok: true, bookings: rows };
    }
    case "booking_save": {
      const f = bookingFields(d);
      const id = str(d.id, 40);
      if (id && !uuidRe.test(id)) throw new UserError("Unknown booking.");
      const row = await run(async (tx) => {
        if (id) {
          const r = await tx`update woodshole_valet.bookings set ${tx(f)} where id = ${id} and user_id = ${u.sub} returning *`;
          if (!r.length) throw new UserError("We couldn't find that booking on your account.");
          return r[0];
        }
        const r = await tx`insert into woodshole_valet.bookings ${tx({ ...f, user_id: u.sub })} returning *`;
        // keep the customer's phone on their profile for next time (only if they don't have one yet)
        await tx`insert into woodshole_valet.profiles (id, phone) values (${u.sub}, ${f.phone}) on conflict (id) do update set phone = coalesce(woodshole_valet.profiles.phone, excluded.phone)`;
        return r[0];
      });
      return { ok: true, booking: row };
    }
    case "booking_cancel": {
      const id = String(d.id ?? "");
      if (!uuidRe.test(id)) throw new UserError("Unknown booking.");
      const r = await run((tx) => tx`update woodshole_valet.bookings set status = 'cancelled' where id = ${id} and user_id = ${u.sub} returning *`);
      if (!r.length) throw new UserError("We couldn't find that booking on your account.");
      return { ok: true, booking: r[0] };
    }
    case "admin_bookings": {
      return await run(async (tx) => {
        const [{ admin }] = await tx`select woodshole_valet.is_admin() as admin`;
        if (!admin) throw new UserError("This page is for the Woods Hole Valet team.");
        const status = STATUSES.includes(d.status) ? d.status : null;
        const service = SERVICES.includes(d.service_type) ? d.service_type : null;
        const from = when(d.from, "start date", false), to = when(d.to, "end date", false);
        const q = str(d.q, 80);
        const like = q ? "%" + q.replace(/[%_\\]/g, (m) => "\\" + m) + "%" : null;
        const rows = await tx`select b.*,
            p.full_name as customer_name
          from woodshole_valet.bookings b left join woodshole_valet.profiles p on p.id = b.user_id
          where (${status}::text is null or b.status = ${status})
            and (${service}::text is null or b.service_type = ${service})
            and (${from}::timestamptz is null or b.pickup_at >= ${from})
            and (${to}::timestamptz is null or b.pickup_at < ${to})
            and (${like}::text is null or concat_ws(' ', b.vehicle_plate, b.vehicle_make, b.vehicle_model, b.phone, b.pickup_address, b.dropoff_address, b.flight_number, b.customer_email, p.full_name) ilike ${like})
            and (${d.advance_only === true} = false or b.advance_discount)
          order by b.pickup_at asc limit 500`;
        const msgs = d.with_messages ? await tx`select * from woodshole_valet.contact_messages order by created_at desc limit 100` : [];
        return { ok: true, bookings: rows, messages: msgs };
      });
    }
    case "admin_update": {
      const id = String(d.id ?? "");
      if (!uuidRe.test(id)) throw new UserError("Unknown booking.");
      const status = STATUSES.includes(d.status) ? d.status : null;
      if (!status) throw new UserError("Unknown status.");
      const r = await run(async (tx) => {
        const [{ admin }] = await tx`select woodshole_valet.is_admin() as admin`;
        if (!admin) throw new UserError("This page is for the Woods Hole Valet team.");
        return await tx`update woodshole_valet.bookings set status = ${status},
          admin_notes = coalesce(${str(d.admin_notes, 2000)}, admin_notes) where id = ${id} returning *`;
      });
      if (!r.length) throw new UserError("Booking not found.");
      return { ok: true, booking: r[0] };
    }
    case "admin_message_handled": {
      const id = String(d.id ?? "");
      if (!uuidRe.test(id)) throw new UserError("Unknown message.");
      await run((tx) => tx`update woodshole_valet.contact_messages set handled = ${d.handled !== false} where id = ${id}`);
      return { ok: true };
    }
  }
  throw new UserError("Unknown action.");
}

Deno.serve(async (req) => {
  const h = cors(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: h });
  if (req.method !== "POST") return new Response(JSON.stringify({ ok: false, error: "POST only" }), { status: 405, headers: { ...h, "content-type": "application/json" } });
  try {
    const body = await req.json().catch(() => ({}));
    const out = await handle(req, body);
    return new Response(JSON.stringify(out), { headers: { ...h, "content-type": "application/json" } });
  } catch (e) {
    const err = e as { code?: string; message?: string };
    const msg = e instanceof UserError ? e.message
      : err?.code === "42501" ? (err.message?.startsWith("Only") || err.message?.startsWith("This booking") ? err.message : "You don't have permission to do that.")
      : err?.code === "23514" ? "Some details didn't pass our checks. Please review the form."
      : "Something went wrong on our side. Please try again.";
    if (!(e instanceof UserError)) console.error(err?.code, err?.message);
    return new Response(JSON.stringify({ ok: false, error: msg }), { status: e instanceof UserError ? 400 : 500, headers: { ...h, "content-type": "application/json" } });
  }
});
