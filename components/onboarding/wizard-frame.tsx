"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Card } from "@/components/tp/card";
import { Button } from "@/components/tp/button";
import { WizardStepper } from "@/components/tp/stepper";

export function WizardFrame({
  title,
  subtitle,
  steps,
  current,
  onBack,
  onNext,
  nextLabel = "Continue",
  nextLoading,
  nextDisabledReason,
  children,
}: {
  title: string;
  subtitle: string;
  steps: string[];
  current: number;
  onBack?: () => void;
  onNext: () => void;
  nextLabel?: string;
  nextLoading?: boolean;
  nextDisabledReason?: string;
  children: React.ReactNode;
}) {
  const last = current === steps.length - 1;
  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-8">
        <h1 className="text-3xl md:text-4xl">{title}</h1>
        <p className="mt-2 text-lg text-slate-600">{subtitle}</p>
      </div>
      <WizardStepper steps={steps} current={current} className="mb-6" />
      <Card className="!p-6 sm:!p-8">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={current}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.22 }}
          >
            {children}
          </motion.div>
        </AnimatePresence>
        <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-6">
          {onBack ? (
            <Button variant="ghost" onClick={onBack} disabled={nextLoading}>
              <ArrowLeft className="h-4 w-4" aria-hidden /> Back
            </Button>
          ) : (
            <span />
          )}
          <Button size="lg" onClick={onNext} loading={nextLoading} disabled={Boolean(nextDisabledReason)} disabledReason={nextDisabledReason}>
            {nextLabel}
            {!last && <ArrowRight className="h-4 w-4" aria-hidden />}
          </Button>
        </div>
      </Card>
    </div>
  );
}
