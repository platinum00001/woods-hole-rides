import sys, asyncio
from playwright.async_api import async_playwright
base = sys.argv[1]; out = sys.argv[2] if len(sys.argv) > 2 else "."
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        errs = []
        for name, vp, full in [("screenshot.png", {"width": 1366, "height": 900}, False), ("screenshot-mobile.png", {"width": 390, "height": 844}, False), ("full-desktop.png", {"width": 1366, "height": 900}, True)]:
            pg = await b.new_page(viewport=vp)
            pg.on("pageerror", lambda e: errs.append(str(e)))
            await pg.goto(base + "/", wait_until="networkidle")
            await pg.screenshot(path=f"{out}/{name}", full_page=full)
        for path in ["/accessibility", "/partners", "/login", "/privacy", "/terms", "/dashboard", "/admin", "/nope"]:
            pg = await b.new_page()
            pg.on("pageerror", lambda e: errs.append(path + ": " + str(e)))
            r = await pg.goto(base + path, wait_until="networkidle")
            print(path, r.status, pg.url)
        print("JS errors:", errs)
        await b.close()
asyncio.run(main())
