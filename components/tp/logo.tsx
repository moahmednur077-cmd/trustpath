import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

export function Logo({ href = "/", onDark, className }: { href?: string; onDark?: boolean; className?: string }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2.5 font-semibold tracking-tight", className)} aria-label="TrustPath home">
      <span className={cn("flex h-9 w-9 items-center justify-center rounded-xl", onDark ? "bg-white text-navy" : "bg-navy text-white")}>
        <ShieldCheck className="h-5 w-5" aria-hidden />
      </span>
      <span className={cn("text-xl", onDark ? "text-white" : "text-navy")}>TrustPath</span>
    </Link>
  );
}
