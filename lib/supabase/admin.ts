import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigError";
  }
}

let cached: SupabaseClient | null = null;

/** Service-role client. Server only: it bypasses Row Level Security. */
export function admin(): SupabaseClient {
  if (typeof window !== "undefined") throw new Error("admin() must only be called on the server.");
  if (cached) return cached;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new ConfigError("TrustPath isn't connected to its database yet. Add the Supabase keys to .env.local.");
  }
  cached = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return cached;
}

/** Anon client used on the server only to exchange demo credentials for a session. */
export function anonServer(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new ConfigError("TrustPath isn't connected to its database yet. Add the Supabase keys to .env.local.");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
