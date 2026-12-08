"""Live end-to-end test. Usage: python3 tests/e2e.py <phase> <base_url>
phase1: UI sign-up (expects email confirmation message)
phase2: customer B books/edits/cancels + contact/partner forms; customer A isolation
phase3: admin view as A (after A is added to woodshole_valet.admins)"""
import sys, json, asyncio, os, datetime, urllib.request, re
from playwright.async_api import async_playwright, expect
phase, base = sys.argv[1], sys.argv[2].rstrip("/")
A = ("whv-e2e-a@mailinator.com", "Tq8!valet-e2e-A-2026")
B = ("whv-e2e-b@mailinator.com", "Tq8!valet-e2e-B-2026")
OUT = os.path.dirname(os.path.abspath(__file__)) + "/out"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
results = []
def ok(name, cond, extra=""):
    results.append((name, bool(cond))); print(("PASS " if cond else "FAIL ") + name, extra)

async def has(loc, pattern, timeout=12000):
    try:
        await expect(loc).to_contain_text(re.compile(pattern, re.I), timeout=timeout); return True
    except AssertionError: return False

def et(dt):  # datetime-local value
    return dt.strftime("%Y-%m-%dT%H:%M")

async def login(pg, who):
    await pg.goto(base + "/login", wait_until="networkidle")
    await pg.fill("#email", who[0]); await pg.fill("#password", who[1])
    await pg.click("form[data-testid=login-form] button.btn-order")
    await pg.wait_for_url("**/dashboard", timeout=20000)
    await pg.wait_for_load_state("networkidle")

async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        errs = []
        def newctx(**kw):
            return br.new_context(timezone_id="America/New_York", **kw)
        if phase == "phase1":
            c = await newctx(); pg = await c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
            await pg.goto(base + "/login", wait_until="networkidle")
            await pg.click("button[role=tab]:has-text('Create account')")
            await pg.fill("#email", B[0]); await pg.fill("#password", B[1])
            await pg.click("form[data-testid=login-form] button.btn-order")
            msg = pg.locator(".notice"); await msg.wait_for(timeout=15000)
            t = await msg.inner_text(); ok("signup shows confirm-email message", "Check your email" in t, t)
            await pg.click("button[role=tab]:has-text('Sign in')")
            await pg.fill("#email", B[0]); await pg.fill("#password", B[1])
            await pg.click("form[data-testid=login-form] button.btn-order")
            await pg.wait_for_selector(".notice-err", timeout=15000)
            t = await pg.locator(".notice-err").inner_text(); ok("unconfirmed sign-in is blocked with a clear message", "confirm" in t.lower(), t)
        elif phase == "phase2":
            now = datetime.datetime.now()
            c = await newctx(viewport={"width": 1280, "height": 900}); pg = await c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
            await login(pg, B); ok("customer B signs in with email+password", "/dashboard" in pg.url)
            await pg.click("text=New booking")
            # ferry valet booking 3 days out (advance eligible)
            await pg.click("button[data-service=ferry_valet]")
            await pg.fill("#pickup_at", et(now + datetime.timedelta(days=3)))
            await pg.fill("#outbound_sailing", "9:45 AM to Vineyard Haven")
            await pg.fill("#return_at", et(now + datetime.timedelta(days=5)))
            await pg.fill("#return_sailing", "4:30 PM from Vineyard Haven")
            await pg.fill("#return_location", "Ferry terminal curbside")
            await pg.fill("#vehicle_make", "Subaru"); await pg.fill("#vehicle_model", "Outback"); await pg.fill("#vehicle_color", "Green"); await pg.fill("#vehicle_plate", "E2E-001")
            await pg.fill("#keys_notes", "Leaving spare key in glovebox envelope")
            await pg.fill("#phone", "508-555-0101")
            note = await pg.locator("[data-testid=discount-note]").inner_text(); ok("advance discount shown in form for 3-day-out pickup", "qualifies" in note, note[:80])
            await pg.click("form[data-testid=booking-form] button.btn-order")
            await pg.wait_for_selector("[data-testid=flash]", timeout=15000)
            cards = pg.locator("[data-testid=booking-card]")
            await expect(cards).to_have_count(1, timeout=10000)
            txt = await cards.first.inner_text(); ok("ferry booking created and listed as Requested", "Requested" in txt and "Subaru" in txt)
            ok("ferry booking flagged with advance discount", await has(cards.first, "advance discount"))
            # airport booking 3 hours out (not eligible)
            await pg.click("text=New booking")
            await pg.click("button[data-service=airport]")
            await pg.fill("#pickup_address", "12 Main St, Falmouth, MA")
            await pg.fill("#dropoff_address", "Boston Logan International Airport (BOS)")
            await pg.fill("#pickup_at", et(now + datetime.timedelta(hours=3)))
            await pg.fill("#flight_number", "E2E 123"); await pg.fill("#passengers", "2"); await pg.fill("#luggage", "3")
            await pg.fill("#accessibility_needs", "Folding wheelchair")
            await pg.fill("#phone", "508-555-0101")
            note = await pg.locator("[data-testid=discount-note]").inner_text(); ok("no advance discount for 3-hour-out pickup", "doesn" in note, note[:80])
            await pg.click("form[data-testid=booking-form] button.btn-order")
            await expect(cards).to_have_count(2, timeout=15000)
            air = cards.filter(has_text="Airport Transfer"); t = await air.inner_text()
            ok("airport booking stores passengers/bags/flight/accessibility", "2" in t and "E2E 123" in t and "Folding wheelchair" in t)
            ok("airport booking not flagged for discount", "advance discount" not in t.lower())
            # edit ferry booking
            ferry = cards.filter(has_text="Ferry Valet")
            await ferry.locator("text=Edit").click()
            await pg.fill("#vehicle_color", "Forest green"); await pg.fill("#return_sailing", "6:15 PM from Oak Bluffs")
            await pg.click("form[data-testid=booking-form] button.btn-order")
            await pg.wait_for_selector("[data-testid=flash]:has-text('updated')", timeout=15000)
            ok("edit booking saves changes", await has(cards.filter(has_text="Ferry Valet"), "Forest green.*|6:15 PM") and await has(cards.filter(has_text="Ferry Valet"), "6:15 PM"))
            await pg.screenshot(path=f"{ROOT}/screenshot-dashboard.png", full_page=False)
            # cancel airport booking
            pg.once("dialog", lambda d: asyncio.ensure_future(d.accept()))
            await cards.filter(has_text="Airport Transfer").locator("text=Cancel booking").click()
            await pg.wait_for_selector("[data-testid=flash]:has-text('cancelled')", timeout=15000)
            ok("cancel booking sets Cancelled", await has(pg.locator("[data-testid=booking-card]", has_text="Airport Transfer"), "Cancelled"))
            token = await pg.evaluate("JSON.parse(localStorage.getItem('whv-auth')).access_token")
            ids = await pg.evaluate("Array.from(document.querySelectorAll('[data-testid=booking-card]')).map(e=>e.dataset.id)")
            json.dump({"b_ids": ids}, open(f"{OUT}/e2e-state.json", "w"))
            # B cannot change status itself via the API
            r = await pg.evaluate("""async ([id]) => { const t = JSON.parse(localStorage.getItem('whv-auth')).access_token;
                const r = await fetch('https://oiousqgzqcjanikglkxl.supabase.co/functions/v1/woodshole-valet-api', {method:'POST', headers:{'content-type':'application/json', apikey:'sb_publishable_IJHa5taHcttV2DSZq45fWQ_bVbRDbA2', authorization:'Bearer '+t}, body: JSON.stringify({action:'admin_update', data:{id, status:'completed'}})}); return await r.json(); }""", [ids[0]])
            ok("customer cannot use admin_update", r.get("ok") is False, json.dumps(r))
            # admin page denied for B
            await pg.goto(base + "/admin", wait_until="networkidle")
            await pg.wait_for_selector("[data-testid=admin-denied]", timeout=15000); ok("non-admin sees Team only on /admin", True)
            # contact form + partner form (signed out context)
            c2 = await newctx(); p2 = await c2.new_page(); p2.on("pageerror", lambda e: errs.append(str(e)))
            await p2.goto(base + "/#contact", wait_until="networkidle"); await p2.wait_for_timeout(2500)
            await p2.fill("#contact-name", "E2E Contact Test"); await p2.fill("#contact-email", "whv-e2e-contact@mailinator.com"); await p2.fill("#contact-message", "E2E test message - please ignore")
            await p2.click("form[data-testid=contact-form] button"); await p2.wait_for_selector("[data-testid=contact-sent]", timeout=15000); ok("public contact form saves", True)
            await p2.goto(base + "/partners", wait_until="networkidle"); await p2.wait_for_timeout(2500)
            await p2.fill("#partner-name", "E2E Partner Test"); await p2.fill("#org", "E2E Test Org"); await p2.fill("#partner-phone", "508-555-0199"); await p2.select_option("#org_type", "nonprofit"); await p2.fill("#partner-message", "E2E partner test - please ignore")
            await p2.click("form[data-testid=partner-form] button"); await p2.wait_for_selector("[data-testid=partner-sent]", timeout=15000); ok("partner inquiry form saves", True)
            # customer A: isolation
            c3 = await newctx(); p3 = await c3.new_page(); p3.on("pageerror", lambda e: errs.append(str(e)))
            await login(p3, A); await p3.wait_for_selector("[data-testid=no-bookings]", timeout=15000)
            n = await p3.locator("[data-testid=booking-card]").count(); ok("customer A sees none of B's bookings", n == 0)
            r = await p3.evaluate("""async ([id]) => { const t = JSON.parse(localStorage.getItem('whv-auth')).access_token;
                const call = async (body) => (await fetch('https://oiousqgzqcjanikglkxl.supabase.co/functions/v1/woodshole-valet-api', {method:'POST', headers:{'content-type':'application/json', apikey:'sb_publishable_IJHa5taHcttV2DSZq45fWQ_bVbRDbA2', authorization:'Bearer '+t}, body: JSON.stringify(body)})).json();
                return [await call({action:'booking_cancel', data:{id}}), await call({action:'booking_save', data:{id, service_type:'local', pickup_address:'x', dropoff_address:'y', pickup_at:new Date(Date.now()+864e5).toISOString(), phone:'5085550000'}}), await call({action:'admin_bookings', data:{}})]; }""", [ids[0]])
            ok("customer A cannot cancel B's booking", r[0].get("ok") is False, r[0].get("error"))
            ok("customer A cannot edit B's booking", r[1].get("ok") is False, r[1].get("error"))
            ok("customer A cannot list all bookings", r[2].get("ok") is False, r[2].get("error"))
            # anon cannot read
            req = urllib.request.Request("https://oiousqgzqcjanikglkxl.supabase.co/functions/v1/woodshole-valet-api", data=json.dumps({"action": "bookings_list"}).encode(), headers={"content-type": "application/json", "apikey": "sb_publishable_IJHa5taHcttV2DSZq45fWQ_bVbRDbA2"})
            try: body = urllib.request.urlopen(req).read().decode()
            except Exception as e: body = e.read().decode()
            ok("signed-out caller cannot list bookings", '"ok":false' in body, body)
        elif phase == "phase3":
            st = json.load(open(f"{OUT}/e2e-state.json"))
            c = await newctx(viewport={"width": 1280, "height": 900}); pg = await c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
            await login(pg, A)
            await pg.goto(base + "/admin", wait_until="networkidle")
            await pg.wait_for_selector("[data-testid=admin-table] tbody tr[data-id]", timeout=20000)
            rows = await pg.evaluate("Array.from(document.querySelectorAll('[data-testid=admin-table] tbody tr[data-id]')).map(e=>e.dataset.id)")
            ok("admin sees B's bookings", all(i in rows for i in st["b_ids"]), f"{len(rows)} rows")
            row = pg.locator(f"tr[data-id='{st['b_ids'][0]}']")
            ferry_id = None
            for i in st["b_ids"]:
                t = await pg.locator(f"tr[data-id='{i}']").inner_text()
                if "Ferry valet" in t: ferry_id = i
            await pg.locator(f"tr[data-id='{ferry_id}'] [data-testid=status-select]").select_option("parked")
            await pg.wait_for_timeout(2500)
            await pg.reload(wait_until="networkidle"); await pg.wait_for_selector("[data-testid=admin-table] tbody tr[data-id]", timeout=20000)
            v = await pg.locator(f"tr[data-id='{ferry_id}'] [data-testid=status-select]").input_value(); ok("admin status update persists (parked)", v == "parked", v)
            await pg.select_option("#f-svc", "airport"); await pg.click("form[data-testid=admin-filters] button"); await pg.wait_for_timeout(2500)
            svcs = await pg.evaluate("Array.from(document.querySelectorAll('[data-testid=admin-table] tbody tr[data-id] td:nth-child(2)')).map(e=>e.innerText)")
            ok("admin service filter works", len(svcs) > 0 and all(s == "Airport" for s in svcs), str(svcs))
            await pg.select_option("#f-svc", ""); await pg.select_option("#f-status", "cancelled"); await pg.click("form[data-testid=admin-filters] button"); await pg.wait_for_timeout(2500)
            sts = await pg.evaluate("Array.from(document.querySelectorAll('[data-testid=status-select]')).map(e=>e.value)")
            ok("admin status filter works", len(sts) > 0 and all(s == "cancelled" for s in sts), str(sts))
            m = await pg.locator("[data-testid=admin-messages]").inner_text(); ok("admin sees contact + partner messages", "E2E Contact Test" in m and "E2E Partner Test" in m)
            await pg.select_option("#f-status", ""); await pg.click("form[data-testid=admin-filters] button"); await pg.wait_for_timeout(2500)
            await pg.screenshot(path=f"{OUT}/admin.png", full_page=False)
            # B can no longer edit a parked booking
            c2 = await newctx(); p2 = await c2.new_page(); await login(p2, B)
            loc = p2.locator(f"[data-id='{ferry_id}']"); ok("customer sees status Parked, edit locked", await has(loc, "Parked") and await loc.locator("text=Edit").count() == 0)
        print("JS errors:", errs)
        ok("no JS errors", not errs)
        await br.close()
    fails = [n for n, c in results if not c]
    print(f"\n{len(results) - len(fails)}/{len(results)} passed")
    sys.exit(1 if fails else 0)
asyncio.run(main())
