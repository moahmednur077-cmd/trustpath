"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Handshake as HandshakeIcon } from "lucide-react";
import { Button } from "@/components/tp/button";
import { apiFetch, errorMessage, useApi } from "@/lib/auth-client";
import { notify } from "@/lib/toast";

interface Eligibility {
  ok: boolean;
  reason?: string;
  code?: string | null;
}

/**
 * "Start Handshake". Disabled with the exact reason until both sides are verified
 * and neither has an unresolved high-risk warning.
 */
export function HandshakeButton({
  otherUserId,
  size = "md",
  variant = "primary",
  refreshKey = 0,
}: {
  otherUserId: string;
  size?: "sm" | "md" | "lg";
  variant?: "primary" | "secondary" | "accent";
  /** Change this value to re-check eligibility, for example after a new message. */
  refreshKey?: number;
}) {
  const router = useRouter();
  const { data, loading, error } = useApi<Eligibility>(`/api/handshake?with=${otherUserId}`, [refreshKey]);
  const [busy, setBusy] = React.useState(false);

  async function start() {
    setBusy(true);
    try {
      const res = await apiFetch<{ code: string; created: boolean }>("/api/handshake", { method: "POST", json: { otherUserId } });
      if (res.created) notify.success("Handshake complete", "You are both verified.");
      router.push(`/handshake/${res.code}`);
    } catch (e) {
      notify.error("Couldn't start the handshake", errorMessage(e));
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <Button size={size} variant={variant} loading>
        Start Handshake
      </Button>
    );
  }
  const blocked = error ? "We couldn't check this right now. Please try again in a moment." : data && !data.ok ? data.reason : undefined;
  return (
    <Button size={size} variant={variant} loading={busy} disabled={Boolean(blocked)} disabledReason={blocked} onClick={start}>
      <HandshakeIcon className="h-4 w-4" aria-hidden />
      {data?.code ? "Open handshake" : "Start Handshake"}
    </Button>
  );
}
