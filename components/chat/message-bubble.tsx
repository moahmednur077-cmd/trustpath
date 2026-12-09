"use client";

import * as React from "react";
import { ChevronDown, CircleCheck, ShieldAlert, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/tp/button";
import type { FlagDTO, MessageDTO } from "@/lib/types";

function time(iso: string) {
  return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

function FlagBanner({ flags, canReview, onReview }: { flags: FlagDTO[]; canReview: boolean; onReview: () => Promise<void> }) {
  const [open, setOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const high = flags.some((f) => f.risk === "high");
  const allResolved = flags.every((f) => f.resolved);
  const tone = allResolved
    ? "bg-slate-50 text-slate-700 ring-slate-300/60"
    : high
      ? "bg-red-50 text-red-900 ring-red-300/70"
      : "bg-amber-50 text-amber-900 ring-amber-300/70";
  const Icon = allResolved ? CircleCheck : high ? ShieldAlert : TriangleAlert;
  return (
    <div className={cn("mt-1.5 max-w-[34rem] rounded-xl px-3.5 py-3 text-sm ring-1 ring-inset", tone)} role="note">
      <div className="flex items-start gap-2.5">
        <Icon className={cn("mt-0.5 h-[18px] w-[18px] shrink-0", allResolved ? "text-slate-500" : high ? "text-danger" : "text-warn")} aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{allResolved ? "Warning reviewed" : high ? "This message may be risky" : "Take care with this message"}</p>
          <ul className="mt-1 space-y-1">
            {flags.map((f) => (
              <li key={f.id}>{f.reason}</li>
            ))}
          </ul>
          <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold underline-offset-2 hover:underline">
            Why was this flagged?
            <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} aria-hidden />
          </button>
          {open && (
            <p className="mt-1.5 text-xs opacity-90">
              TrustPath looks for patterns scammers often use, like guarantees, pressure to pay, rushing you, or asking for passwords. This is a warning to help you decide, not a verdict. Both of you can see it.
            </p>
          )}
          {canReview && !allResolved && (
            <Button
              size="sm"
              variant="secondary"
              className="mt-3"
              loading={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await onReview();
                } finally {
                  setBusy(false);
                }
              }}
            >
              I&apos;ve read this warning
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export function MessageBubble({ message, mine, onReview }: { message: MessageDTO; mine: boolean; onReview: (flags: FlagDTO[]) => Promise<void> }) {
  const flagged = message.flags.length > 0;
  return (
    <div className={cn("flex flex-col", mine ? "items-end" : "items-start")}>
      <div
        className={cn(
          "max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-base shadow-sm sm:max-w-[34rem]",
          mine ? "rounded-br-md bg-navy text-white" : "rounded-bl-md border border-slate-200 bg-white text-slate-800",
          flagged && !mine && "border-amber-300",
        )}
      >
        {message.body}
      </div>
      <span className="mt-1 px-1 text-xs text-slate-400">{time(message.createdAt)}</span>
      {flagged && <FlagBanner flags={message.flags} canReview={!mine} onReview={() => onReview(message.flags)} />}
    </div>
  );
}
