"use client";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!; // publishable key only

let client: SupabaseClient | null = null;
export function supabase() {
  if (!client) {
    client = createClient(URL, KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce", storageKey: "whv-auth" },
    });
  }
  return client;
}

export const API_URL = `${URL}/functions/v1/woodshole-valet-api`;

export async function api<T = any>(action: string, data: Record<string, unknown> = {}, extra: Record<string, unknown> = {}): Promise<T> {
  const { data: s } = await supabase().auth.getSession();
  const token = s.session?.access_token;
  const r = await fetch(API_URL, {
    method: "POST",
    headers: { "content-type": "application/json", apikey: KEY, authorization: `Bearer ${token ?? KEY}` },
    body: JSON.stringify({ action, data, ...extra }),
  });
  const j = await r.json().catch(() => ({ ok: false, error: "Network problem. Please try again." }));
  if (!j.ok) throw new Error(j.error || "Something went wrong.");
  return j as T;
}
