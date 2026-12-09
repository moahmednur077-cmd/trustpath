"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import type { Session } from "@supabase/supabase-js";
import { supabaseBrowser } from "@/lib/supabase/browser";

export class ApiClientError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

const FRIENDLY = "Something went wrong. Please try again.";

export async function apiFetch<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const headers = new Headers(init.headers);
  try {
    const { data } = await supabaseBrowser().auth.getSession();
    if (data.session) headers.set("authorization", `Bearer ${data.session.access_token}`);
  } catch {
    // Supabase isn't configured in this browser. The server will answer with a friendly message.
  }
  let body = init.body;
  if (init.json !== undefined) {
    headers.set("content-type", "application/json");
    body = JSON.stringify(init.json);
  }
  let res: Response;
  try {
    res = await fetch(path, { ...init, headers, body });
  } catch {
    throw new ApiClientError("We couldn't reach TrustPath. Check your connection and try again.", 0);
  }
  const payload = (await res.json().catch(() => null)) as { error?: string } | null;
  if (!res.ok) throw new ApiClientError(payload?.error ?? FRIENDLY, res.status);
  return payload as T;
}

export function errorMessage(err: unknown): string {
  return err instanceof Error && err.message ? err.message : FRIENDLY;
}

interface AuthState {
  session: Session | null;
  ready: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = React.createContext<AuthState>({ session: null, ready: false, signOut: async () => {} });

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = React.useState<Session | null>(null);
  const [ready, setReady] = React.useState(false);
  const router = useRouter();

  React.useEffect(() => {
    let unsub: (() => void) | undefined;
    try {
      const client = supabaseBrowser();
      client.auth.getSession().then(({ data }) => {
        setSession(data.session);
        setReady(true);
      });
      const { data } = client.auth.onAuthStateChange((_e, s) => setSession(s));
      unsub = () => data.subscription.unsubscribe();
    } catch {
      setReady(true);
    }
    return () => unsub?.();
  }, []);

  const signOut = React.useCallback(async () => {
    try {
      await supabaseBrowser().auth.signOut();
    } finally {
      setSession(null);
      router.push("/");
    }
  }, [router]);

  return <AuthContext.Provider value={{ session, ready, signOut }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => React.useContext(AuthContext);

/** Redirects to /login when nobody is signed in. Returns true once a session exists. */
export function useRequireAuth(): boolean {
  const { session, ready } = useAuth();
  const router = useRouter();
  const [confirmedOut, setConfirmedOut] = React.useState(false);
  React.useEffect(() => {
    if (!ready || session) {
      setConfirmedOut(false);
      return;
    }
    // The context can lag a moment behind a fresh sign-in, so double-check storage before redirecting.
    let cancelled = false;
    let client;
    try {
      client = supabaseBrowser();
    } catch {
      router.replace("/login");
      return;
    }
    client.auth
      .getSession()
      .then(({ data }) => {
        if (cancelled) return;
        if (data.session) return;
        setConfirmedOut(true);
        router.replace("/login");
      })
      .catch(() => {
        if (!cancelled) router.replace("/login");
      });
    return () => {
      cancelled = true;
    };
  }, [ready, session, router]);
  return ready && Boolean(session) && !confirmedOut;
}

/** Tiny data hook: loads from an /api path and reports loading and a friendly error. */
export function useApi<T>(path: string | null, deps: React.DependencyList = [], pollMs?: number) {
  const [data, setData] = React.useState<T | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(Boolean(path));
  const [tick, setTick] = React.useState(0);

  React.useEffect(() => {
    if (!path) return;
    let cancelled = false;
    const run = async (first: boolean) => {
      if (first) setLoading(true);
      try {
        const res = await apiFetch<T>(path);
        if (!cancelled) {
          setData(res);
          setError(null);
        }
      } catch (e) {
        if (!cancelled) setError(errorMessage(e));
      } finally {
        if (!cancelled && first) setLoading(false);
      }
    };
    run(true);
    let timer: ReturnType<typeof setInterval> | undefined;
    if (pollMs) {
      timer = setInterval(() => {
        if (document.visibilityState === "visible") run(false);
      }, pollMs);
    }
    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, tick, pollMs, ...deps]);

  return { data, error, loading, setData, reload: () => setTick((t) => t + 1) };
}

export async function signInWithPassword(email: string, password: string): Promise<void> {
  let client;
  try {
    client = supabaseBrowser();
  } catch {
    throw new Error("TrustPath isn't connected to its database yet. Add the Supabase keys to .env.local.");
  }
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) {
    if (/invalid|credentials/i.test(error.message)) throw new Error("That email and password don't match. Please try again.");
    throw new Error("We couldn't sign you in right now. Please try again.");
  }
}

export async function adoptSession(tokens: { access_token: string; refresh_token: string }): Promise<void> {
  const { error } = await supabaseBrowser().auth.setSession(tokens);
  if (error) throw new Error("We couldn't open that session. Please try again.");
}
