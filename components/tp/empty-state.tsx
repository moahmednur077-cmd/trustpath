import * as React from "react";
import { cn } from "@/lib/utils";

export function EmptyState({
  icon,
  title,
  hint,
  className,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  hint: string;
  className?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-6 py-10 text-center", className)}>
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-accent shadow-sm ring-1 ring-slate-200 [&>svg]:h-6 [&>svg]:w-6">{icon}</div>
      <p className="font-semibold text-navy">{title}</p>
      <p className="mt-1 max-w-xs text-sm text-slate-500">{hint}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
