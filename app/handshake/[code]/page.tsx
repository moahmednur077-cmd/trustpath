"use client";

import { useParams } from "next/navigation";
import { AppShell } from "@/components/app/app-shell";
import { HandshakeView } from "@/components/handshake/handshake-view";

export default function HandshakePage() {
  const params = useParams<{ code: string }>();
  return (
    <AppShell>
      <HandshakeView code={params.code} />
    </AppShell>
  );
}
