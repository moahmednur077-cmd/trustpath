"use client";

import * as React from "react";
import { animate, useReducedMotion } from "framer-motion";
import { riskColor } from "@/lib/risk";
import { cn } from "@/lib/utils";
import type { Risk } from "@/lib/types";

export function ScoreRing({
  score,
  risk,
  size = 200,
  animated = true,
  delay = 0.2,
  caption = "Trust score",
  className,
}: {
  /** null means not scored yet. */
  score: number | null;
  risk?: Risk | null;
  size?: number;
  animated?: boolean;
  delay?: number;
  caption?: string;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const target = score ?? 0;
  const [shown, setShown] = React.useState(animated && !reduce ? 0 : target);

  React.useEffect(() => {
    if (!animated || reduce) {
      setShown(target);
      return;
    }
    const controls = animate(0, target, {
      duration: 1.5,
      delay,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setShown(v),
    });
    return () => controls.stop();
  }, [target, animated, reduce, delay]);

  const stroke = Math.max(10, Math.round(size / 15));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const color = score === null ? "#CBD5E1" : riskColor[risk ?? "low"];
  const label = score === null ? "Trust score not available yet" : `Trust score ${score} out of 100`;

  return (
    <div className={cn("relative inline-flex items-center justify-center", className)} style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#E8EDF6" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.min(shown, 100) / 100)}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-semibold tabular-nums tracking-tight text-navy" style={{ fontSize: size * 0.28 }}>
          {score === null ? "—" : Math.round(shown)}
        </span>
        <span className="mt-0.5 text-sm font-medium text-slate-500">{caption}</span>
      </div>
    </div>
  );
}
