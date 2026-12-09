"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { TopBar } from "@/components/tp/top-bar";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/tp/empty-state";
import { Button } from "@/components/tp/button";
import { useApi, useAuth, useRequireAuth } from "@/lib/auth-client";
import type { MeDTO } from "@/lib/types";
import { PlugZap } from "lucide-react";

interface MeContext {
  me: MeDTO;
  reload: () => void;
}

const Ctx = React.createContext<MeContext | null>(null);

export function useMe(): MeContext {
  const v = React.useContext(Ctx);
  if (!v) throw new Error("useMe must be used inside AppShell");
  return v;
}

/** Signed-in frame: checks the session, loads the profile, shows the top bar. */
export function AppShell({ children, requireOnboarded = true }: { children: React.ReactNode; requireOnboarded?: boolean }) {
  const authed = useRequireAuth();
  const { signOut } = useAuth();
  const router = useRouter();
  const { data, error, loading, reload } = useApi<MeDTO>(authed ? "/api/me" : null);

  React.useEffect(() => {
    if (data && requireOnboarded && !data.onboarded) router.replace("/onboarding");
  }, [data, requireOnboarded, router]);

  return (
    <div className="min-h-screen bg-canvas">
      <TopBar user={data ? { name: data.fullName, role: data.role } : null} onSignOut={signOut} />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {!authed || loading ? (
          <div className="space-y-4" aria-busy>
            <Skeleton className="h-10 w-64" />
            <Skeleton className="h-64" />
          </div>
        ) : error || !data ? (
          <EmptyState
            icon={<PlugZap />}
            title="We couldn't load your profile"
            hint={error ?? "Please try again in a moment."}
            action={<Button onClick={reload}>Try again</Button>}
          />
        ) : requireOnboarded && !data.onboarded ? null : (
          <Ctx.Provider value={{ me: data, reload }}>{children}</Ctx.Provider>
        )}
      </main>
    </div>
  );
}
