"use client";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { GOOGLE_ENABLED } from "@/lib/config";

type Mode = "signin" | "signup" | "magic" | "reset" | "update";

export default function LoginForm() {
  const params = useSearchParams();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>((params.get("mode") as Mode) || "signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const next = params.get("next") || "/dashboard";
  const redirectTo = typeof window !== "undefined" ? `${window.location.origin}${next}` : undefined;

  useEffect(() => {
    const sb = supabase();
    const { data } = sb.auth.onAuthStateChange((ev, s) => {
      if (ev === "PASSWORD_RECOVERY") setMode("update");
      else if (s && ev === "SIGNED_IN" && mode !== "update") router.replace(next);
    });
    sb.auth.getSession().then(({ data: d }) => { if (d.session && mode !== "update") router.replace(next); });
    return () => data.subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const sb = supabase();
    try {
      if (mode === "signin") {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.replace(next);
      } else if (mode === "signup") {
        if (password.length < 8) throw new Error("Please use a password of at least 8 characters.");
        const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: redirectTo } });
        if (error) throw error;
        if (data.session) router.replace(next);
        else setMsg({ ok: true, text: "Almost there! Check your email and click the confirmation link, then sign in." });
      } else if (mode === "magic") {
        const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo } });
        if (error) throw error;
        setMsg({ ok: true, text: "Check your email for a sign-in link. Open it on this device and browser." });
      } else if (mode === "reset") {
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: typeof window !== "undefined" ? `${window.location.origin}/login?mode=update` : undefined });
        if (error) throw error;
        setMsg({ ok: true, text: "If that email has an account, a reset link is on its way." });
      } else if (mode === "update") {
        if (password.length < 8) throw new Error("Please use a password of at least 8 characters.");
        const { error } = await sb.auth.updateUser({ password });
        if (error) throw error;
        setMsg({ ok: true, text: "Password updated. Taking you to your bookings…" });
        setTimeout(() => router.replace("/dashboard"), 900);
      }
    } catch (x) {
      const m = (x as Error).message || "Something went wrong.";
      setMsg({ ok: false, text: /invalid login/i.test(m) ? "That email and password don't match. Try again or reset your password." : /rate limit/i.test(m) ? "We're sending a lot of sign-in emails right now. Please try again in a little while, or sign in with your password." : /not confirmed/i.test(m) ? "Please confirm your email first — check your inbox for the link." : m });
    } finally { setBusy(false); }
  }

  async function google() {
    await supabase().auth.signInWithOAuth({ provider: "google", options: { redirectTo } });
  }

  const tabs: { id: Mode; label: string }[] = [
    { id: "signin", label: "Sign in" }, { id: "signup", label: "Create account" }, { id: "magic", label: "Email me a link" },
  ];
  const needsPassword = mode === "signin" || mode === "signup" || mode === "update";

  return (
    <div className="card">
      {mode !== "update" && mode !== "reset" ? (
        <div className="seg !grid-cols-3 mb-6" role="tablist">
          {tabs.map((t) => (<button key={t.id} type="button" role="tab" aria-pressed={mode === t.id} aria-selected={mode === t.id} onClick={() => { setMode(t.id); setMsg(null); }}>{t.label}</button>))}
        </div>
      ) : <h2 className="text-2xl mb-4">{mode === "reset" ? "Reset your password" : "Choose a new password"}</h2>}
      <form onSubmit={submit} className="grid gap-4" data-testid="login-form">
        {mode !== "update" ? (
          <div className="field"><label htmlFor="email">Email</label><input id="email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" /></div>
        ) : null}
        {needsPassword ? (
          <div className="field"><label htmlFor="password">{mode === "update" ? "New password" : "Password"}</label>
            <input id="password" type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={mode === "signin" ? 1 : 8} autoComplete={mode === "signin" ? "current-password" : "new-password"} />
            {mode !== "signin" ? <span className="hint">At least 8 characters.</span> : null}</div>
        ) : null}
        {msg ? <div className={`notice ${msg.ok ? "notice-ok" : "notice-err"}`} role={msg.ok ? "status" : "alert"}>{msg.text}</div> : null}
        <button className="btn btn-order" disabled={busy}>
          {busy ? "One moment…" : mode === "signin" ? "Sign in" : mode === "signup" ? "Create my account" : mode === "magic" ? "Send my sign-in link" : mode === "reset" ? "Send reset link" : "Save new password"}
        </button>
      </form>
      <div className="mt-5 flex flex-wrap justify-between gap-3 text-sm">
        {mode === "signin" ? <button type="button" className="underline text-navy" onClick={() => { setMode("reset"); setMsg(null); }}>Forgot your password?</button> : null}
        {mode === "reset" ? <button type="button" className="underline text-navy" onClick={() => setMode("signin")}>Back to sign in</button> : null}
      </div>
      {GOOGLE_ENABLED && mode !== "update" ? (
        <><div className="my-5 text-center text-muted text-sm">or</div>
          <button type="button" className="btn btn-ghost w-full" onClick={google}>Continue with Google</button></>
      ) : null}
      <p className="mt-6 text-sm text-muted">By creating an account you agree to our <a href="/terms">Terms</a> and <a href="/privacy">Privacy Policy</a>.</p>
    </div>
  );
}
