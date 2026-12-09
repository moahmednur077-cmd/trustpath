"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { BadgeCheck, Check, Copy, ExternalLink, Globe, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { Card, CardHeader } from "@/components/tp/card";
import { Avatar } from "@/components/tp/avatar";
import { StatusBadge } from "@/components/tp/badge";
import { Button, ButtonLink } from "@/components/tp/button";
import { Seal } from "@/components/tp/seal";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/tp/empty-state";
import { useApi } from "@/lib/auth-client";
import { notify } from "@/lib/toast";
import { formatDate } from "@/lib/utils";
import { fadeUp, stagger } from "@/lib/motion";
import { SearchX } from "lucide-react";
import type { PublicCard } from "@/lib/types";

interface View {
  proof: { code: string; createdAt: string; student: { name: string }; consultant: { name: string; businessName: string | null } };
  self: PublicCard;
  other: PublicCard;
}

function Person({ name, role, detail }: { name: string; role: string; detail?: string | null }) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <Avatar name={name} size="lg" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-lg font-semibold text-navy">{name}</p>
        <p className="text-sm text-slate-500">{detail ? `${role} · ${detail}` : role}</p>
        <div className="mt-1.5"><StatusBadge status="verified" /></div>
      </div>
    </div>
  );
}

export function HandshakeView({ code }: { code: string }) {
  const { data, error, loading } = useApi<View>(`/api/handshake/${code}`);
  const [qr, setQr] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);
  const verifyUrl = typeof window !== "undefined" ? `${window.location.origin}/verify/${code}` : `/verify/${code}`;

  React.useEffect(() => {
    if (!data) return;
    let cancelled = false;
    (async () => {
      const QRCode = (await import("qrcode")).default;
      const url = await QRCode.toDataURL(`${window.location.origin}/verify/${code}`, { width: 360, margin: 1, color: { dark: "#0B1F4B", light: "#FFFFFF" } });
      if (!cancelled) setQr(url);
    })().catch(() => setQr(null));

    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      (async () => {
        const confetti = (await import("canvas-confetti")).default;
        const colors = ["#2F6BFF", "#0B1F4B", "#16A34A", "#F59E0B", "#8DB0FF"];
        confetti({ particleCount: 140, spread: 80, origin: { y: 0.35 }, colors });
        setTimeout(() => confetti({ particleCount: 70, angle: 60, spread: 60, origin: { x: 0, y: 0.6 }, colors }), 250);
        setTimeout(() => confetti({ particleCount: 70, angle: 120, spread: 60, origin: { x: 1, y: 0.6 }, colors }), 400);
      })().catch(() => undefined);
    }
    return () => {
      cancelled = true;
    };
  }, [data, code]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(verifyUrl);
      setCopied(true);
      notify.success("Link copied", "Anyone with it can check this handshake.");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      notify.error("Couldn't copy the link", "Select it and copy it by hand.");
    }
  }

  if (loading) return <div className="mx-auto max-w-3xl space-y-4"><Skeleton className="h-24" /><Skeleton className="h-80" /></div>;
  if (error || !data) {
    return (
      <div className="mx-auto max-w-lg">
        <EmptyState icon={<SearchX />} title="We couldn't open this handshake" hint={error ?? "Check the link and try again."} action={<ButtonLink href="/dashboard" variant="secondary">Back to dashboard</ButtonLink>} />
      </div>
    );
  }

  const { proof, other } = data;
  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="mx-auto max-w-4xl">
      <motion.div variants={fadeUp} className="text-center">
        <motion.span
          initial={{ scale: 0.4, rotate: -20 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 220, damping: 14, delay: 0.1 }}
          className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-ok text-white shadow-lift"
        >
          <BadgeCheck className="h-11 w-11" aria-hidden />
        </motion.span>
        <h1 className="mt-6 text-4xl md:text-5xl">Handshake complete</h1>
        <p className="mx-auto mt-3 max-w-xl text-lg text-slate-600">You are both verified. Share the QR code or the link so anyone can check it.</p>
      </motion.div>

      <div className="mt-10 grid gap-6 md:grid-cols-[1fr_auto]">
        <motion.div variants={fadeUp} className="space-y-4">
          <Person name={proof.student.name} role="Student" />
          <Person name={proof.consultant.name} role="Consultant" detail={proof.consultant.businessName} />
          <Card>
            <CardHeader title={`${other.name.split(" ")[0]}'s contact details`} hint="Unlocked because you shook hands." />
            <ul className="space-y-3 text-base text-slate-700">
              {other.student?.contactEmail && <li className="flex items-center gap-3"><Mail className="h-4 w-4 text-slate-400" aria-hidden />{other.student.contactEmail}</li>}
              {other.student?.contactPhone && <li className="flex items-center gap-3"><Phone className="h-4 w-4 text-slate-400" aria-hidden />{other.student.contactPhone}</li>}
              {other.consultant && (
                <>
                  <li className="flex items-center gap-3"><MapPin className="h-4 w-4 text-slate-400" aria-hidden />{other.consultant.officeAddress}</li>
                  <li className="flex items-center gap-3"><Globe className="h-4 w-4 text-slate-400" aria-hidden />{other.consultant.website.replace(/^https?:\/\//, "")}</li>
                </>
              )}
            </ul>
            <div className="mt-5">
              <ButtonLink href={`/chat/${other.id}`} variant="secondary" size="sm"><MessageCircle className="h-4 w-4" aria-hidden /> Back to chat</ButtonLink>
            </div>
          </Card>
        </motion.div>

        <motion.div variants={fadeUp}>
          <Card className="flex flex-col items-center text-center md:w-80">
            <p className="text-sm font-semibold uppercase tracking-wider text-accent">Scan to see the proof</p>
            <div className="mt-4 flex h-56 w-56 items-center justify-center rounded-2xl border border-slate-200 bg-white p-2">
              {qr ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={qr} alt="QR code that opens the public proof page" className="h-full w-full" />
              ) : (
                <Skeleton className="h-full w-full" />
              )}
            </div>
            <p className="mt-4 text-sm text-slate-500">Verified on {formatDate(proof.createdAt)}</p>
            <div className="mt-4 flex w-full flex-col gap-2">
              <Button variant="secondary" onClick={copy}>
                {copied ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />} {copied ? "Copied" : "Copy link"}
              </Button>
              <Link href={`/verify/${code}`} target="_blank" className="inline-flex items-center justify-center gap-1.5 text-sm font-medium text-accent hover:underline">
                Open public page <ExternalLink className="h-3.5 w-3.5" aria-hidden />
              </Link>
            </div>
            <div className="mt-5"><Seal /></div>
          </Card>
        </motion.div>
      </div>
    </motion.div>
  );
}
