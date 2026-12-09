"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/** Wizard variant: progress bar plus numbered step labels. */
export function WizardStepper({ steps, current, className }: { steps: string[]; current: number; className?: string }) {
  const pct = ((current + 1) / steps.length) * 100;
  return (
    <div className={className}>
      <div className="mb-3 flex items-center justify-between text-sm font-medium">
        <span className="text-navy">
          Step {current + 1} of {steps.length}
        </span>
        <span className="text-slate-500">{steps[current]}</span>
      </div>
      <div
        className="h-2 overflow-hidden rounded-full bg-slate-200"
        role="progressbar"
        aria-valuemin={1}
        aria-valuemax={steps.length}
        aria-valuenow={current + 1}
        aria-label="Onboarding progress"
      >
        <motion.div className="h-full rounded-full bg-accent" initial={false} animate={{ width: `${pct}%` }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }} />
      </div>
      <ol className="mt-4 hidden justify-between gap-2 sm:flex">
        {steps.map((s, i) => (
          <li key={s} className="flex items-center gap-2 text-sm">
            <span
              className={cn(
                "flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold",
                i < current ? "bg-accent text-white" : i === current ? "bg-navy text-white" : "bg-slate-200 text-slate-500",
              )}
            >
              {i < current ? <Check className="h-3.5 w-3.5" aria-hidden /> : i + 1}
            </span>
            <span className={cn(i === current ? "font-semibold text-navy" : "text-slate-500")}>{s}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export type ProgressState = "pending" | "active" | "done";

/** Progress variant: animated list used on the verification screen. */
export function ProgressStepper({ steps }: { steps: { label: string; state: ProgressState }[] }) {
  return (
    <ol className="space-y-3" aria-live="polite">
      {steps.map((s, i) => (
        <motion.li
          key={s.label}
          initial={{ opacity: 0, x: -12 }}
          animate={{ opacity: s.state === "pending" ? 0.5 : 1, x: 0 }}
          transition={{ delay: i * 0.12, duration: 0.35 }}
          className={cn(
            "flex items-center gap-4 rounded-2xl border px-5 py-4 transition-colors",
            s.state === "active" ? "border-accent/40 bg-accent-50" : s.state === "done" ? "border-green-200 bg-green-50/60" : "border-slate-200 bg-white",
          )}
        >
          <span
            className={cn(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
              s.state === "done" ? "bg-ok text-white" : s.state === "active" ? "bg-accent text-white" : "bg-slate-100 text-slate-400",
            )}
          >
            {s.state === "done" ? <Check className="h-5 w-5" aria-hidden /> : s.state === "active" ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : <span className="text-sm font-semibold">{i + 1}</span>}
          </span>
          <span className={cn("text-lg font-medium", s.state === "pending" ? "text-slate-400" : "text-navy")}>{s.label}</span>
          <span className="sr-only">{s.state === "done" ? "Done" : s.state === "active" ? "In progress" : "Waiting"}</span>
        </motion.li>
      ))}
    </ol>
  );
}
