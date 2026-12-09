import * as React from "react";
import { BadgeCheck, CircleDashed, ShieldAlert, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { riskLabel, riskTone, statusLabel, statusTone, type Tone } from "@/lib/risk";
import type { Risk, Status } from "@/lib/types";

const tones: Record<Tone, string> = {
  ok: "bg-green-50 text-green-700 ring-green-600/20",
  warn: "bg-amber-50 text-amber-700 ring-amber-600/25",
  danger: "bg-red-50 text-red-700 ring-red-600/20",
  info: "bg-accent-50 text-accent-600 ring-accent/25",
  neutral: "bg-slate-100 text-slate-600 ring-slate-500/15",
};

export function Badge({
  tone = "neutral",
  icon,
  className,
  children,
}: {
  tone?: Tone;
  icon?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium ring-1 ring-inset", tones[tone], className)}>
      {icon}
      {children}
    </span>
  );
}

export function StatusBadge({ status, risk, className }: { status: Status; risk?: Risk | null; className?: string }) {
  const tone = statusTone(status, risk);
  const icon =
    status === "verified" ? <BadgeCheck className="h-4 w-4" /> : status === "flagged" ? <ShieldAlert className="h-4 w-4" /> : <CircleDashed className="h-4 w-4" />;
  return (
    <Badge tone={tone} icon={icon} className={className}>
      {statusLabel[status]}
    </Badge>
  );
}

export function RiskBadge({ risk, className }: { risk: Risk; className?: string }) {
  return (
    <Badge tone={riskTone[risk]} icon={risk === "low" ? <BadgeCheck className="h-4 w-4" /> : <TriangleAlert className="h-4 w-4" />} className={className}>
      {riskLabel[risk]}
    </Badge>
  );
}
