// Fails if a service-role key, JWT secret or DB URL ends up in the repo or the built client bundle.
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";
const bad = [/service_role/i, /sb_secret_[A-Za-z0-9]/, /SUPABASE_SERVICE_ROLE_KEY\s*=\s*\S+/, /postgres(ql)?:\/\/[^\s"'`]+:[^\s"'`]+@/];
const allow = new Set(["supabase/functions/woodshole-valet-api/index.ts", "tests/check-secrets.mjs", "supabase/migrations/001_woodshole_valet.sql", "supabase/migrations/002_customer_email.sql", "supabase/seed.sql", "SETUP.md", "README.md", "tests/rls.test.sql"]);
const skip = new Set(["node_modules", ".git", ".vercel", "source", "tests/out", "graphics"]);
let fails = 0;
function walk(dir, rel = "") {
  for (const f of readdirSync(dir)) {
    const r = rel ? `${rel}/${f}` : f;
    if (skip.has(r) || skip.has(f)) continue;
    const p = join(dir, f);
    if (statSync(p).isDirectory()) { walk(p, r); continue; }
    if (!/\.(m?[jt]sx?|json|sql|md|env.*|html|css|txt)$/.test(f) && !f.startsWith(".env")) continue;
    if (allow.has(r) || r.startsWith(".next/cache")) continue;
    const s = readFileSync(p, "utf8");
    for (const b of bad) if (b.test(s)) { console.log("SECRET-LIKE:", r, b); fails++; }
  }
}
walk(".");
if (existsSync(".next/static")) console.log("checked built client bundle too");
if (fails) { console.error(`${fails} problem(s)`); process.exit(1); }
console.log("OK: no secret keys found");
