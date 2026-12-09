import { BadgeCheck } from "lucide-react";
import { cn } from "@/lib/utils";

export function Seal({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "inline-flex items-center gap-3 rounded-full border border-navy/15 bg-white py-2 pl-2 pr-5 shadow-card",
        className,
      )}
    >
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-navy text-white">
        <BadgeCheck className="h-6 w-6" aria-hidden />
      </span>
      <span className="text-left leading-tight">
        <span className="block text-xs font-medium uppercase tracking-wider text-slate-500">Verified by</span>
        <span className="block text-base font-semibold text-navy">TrustPath</span>
      </span>
    </div>
  );
}
