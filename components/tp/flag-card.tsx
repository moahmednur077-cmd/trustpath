"use client";

import * as React from "react";
import { ChevronDown, Clock } from "lucide-react";
import { cn, timeAgo } from "@/lib/utils";
import { RiskBadge } from "@/components/tp/badge";
import type { FlagDTO, Risk } from "@/lib/types";

const border: Record<Risk, string> = {
  low: "border-l-ok",
  medium: "border-l-warn",
  high: "border-l-danger",
};

export function FlagCard({
  flag,
  showWhy = true,
  action,
  className,
}: {
  flag: Pick<FlagDTO, "risk" | "reason" | "createdAt" | "resolved" | "source">;
  showWhy?: boolean;
  action?: React.ReactNode;
  className?: string;
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <div className={cn("rounded-xl border border-slate-200/80 border-l-4 bg-white p-4 shadow-sm", border[flag.risk], flag.resolved && "opacity-60", className)}>
      <div className="flex flex-wrap items-center gap-2">
        <RiskBadge risk={flag.risk} />
        {flag.resolved && <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">Reviewed</span>}
        <span className="ml-auto inline-flex items-center gap-1 text-sm text-slate-500">
          <Clock className="h-3.5 w-3.5" aria-hidden />
          {timeAgo(flag.createdAt)}
        </span>
      </div>
      <p className="mt-2.5 text-base text-slate-700">{flag.reason}</p>
      {(showWhy || action) && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          {showWhy ? (
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              className="inline-flex items-center gap-1 rounded-md text-sm font-medium text-accent hover:underline"
            >
              Why was this flagged?
              <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} aria-hidden />
            </button>
          ) : (
            <span />
          )}
          {action}
        </div>
      )}
      {open && (
        <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
          {flag.source === "ai"
            ? "Our AI noticed a pattern that scammers sometimes use. "
            : flag.source === "verification"
              ? "This came from checking the uploaded document against what was entered. "
              : "Our checks look for wording that scammers often use. "}
          This is a warning to help you decide, not a verdict.
        </p>
      )}
    </div>
  );
}
