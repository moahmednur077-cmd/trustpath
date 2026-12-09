"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { ArrowRight, Info } from "lucide-react";
import { Card } from "@/components/tp/card";
import { ProgressStepper, type ProgressState } from "@/components/tp/stepper";
import { ScoreRing } from "@/components/tp/score-ring";
import { StatusBadge } from "@/components/tp/badge";
import { ChecklistItem } from "@/components/tp/checklist-item";
import { ButtonLink } from "@/components/tp/button";
import type { VerificationOutcome } from "@/lib/types";

const LABELS = ["Reading your document", "Checking the registry", "Calculating trust score"];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Animated progress while the real verification call runs.
 * Each step shows for at least a moment, and the last step waits for the real result.
 */
export function VerificationProgress({
  run,
  onFail,
  registryLabel = LABELS[1],
}: {
  run: () => Promise<VerificationOutcome>;
  onFail: (message: string) => void;
  registryLabel?: string;
}) {
  const [active, setActive] = React.useState(0);
  const [result, setResult] = React.useState<VerificationOutcome | null>(null);
  const started = React.useRef(false);

  React.useEffect(() => {
    if (started.current) return;
    started.current = true;
    const promise = run();
    // Avoid an unhandled rejection while the animation plays.
    const settled = promise.then((r) => ({ ok: true as const, r }), (e: unknown) => ({ ok: false as const, e }));
    (async () => {
      await sleep(1100);
      setActive(1);
      await sleep(1100);
      setActive(2);
      const outcome = await settled;
      await sleep(700);
      if (outcome.ok) {
        setActive(3);
        await sleep(450);
        setResult(outcome.r);
      } else {
        onFail(outcome.e instanceof Error ? outcome.e.message : "Something went wrong. Please try again.");
      }
    })();
  }, [run, onFail]);

  const steps = [LABELS[0], registryLabel, LABELS[2]].map((label, i) => ({
    label,
    state: (i < active ? "done" : i === active ? "active" : "pending") as ProgressState,
  }));

  if (!result) {
    return (
      <div className="mx-auto max-w-xl">
        <h1 className="text-3xl md:text-4xl">Checking your details</h1>
        <p className="mb-8 mt-2 text-lg text-slate-600">This only takes a moment. Please keep this page open.</p>
        <ProgressStepper steps={steps} />
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mx-auto max-w-xl">
      <Card className="text-center !p-8 sm:!p-10">
        <p className="text-sm font-semibold uppercase tracking-wider text-accent">Your result</p>
        <h1 className="mt-2 text-3xl md:text-4xl">
          {result.status === "verified" ? "You're verified" : "We found a few things to look at"}
        </h1>
        <div className="my-8 flex justify-center">
          <ScoreRing score={result.score} risk={result.risk} size={220} />
        </div>
        <StatusBadge status={result.status} risk={result.risk} className="!px-4 !py-1.5 !text-base" />
        <ul className="mt-8 space-y-3 rounded-2xl bg-canvas p-5 text-left">
          {result.reasons.map((r) => (
            <ChecklistItem key={r.text} state={r.state} text={r.text} />
          ))}
        </ul>
        {result.usedFallback && (
          <p className="mt-4 flex items-start justify-center gap-2 text-sm text-slate-500">
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            Checked with basic rules because we couldn&apos;t read the document automatically.
          </p>
        )}
        <ButtonLink href="/dashboard" size="lg" className="mt-8 w-full">
          Go to my dashboard <ArrowRight className="h-5 w-5" aria-hidden />
        </ButtonLink>
      </Card>
    </motion.div>
  );
}
