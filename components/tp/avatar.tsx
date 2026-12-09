import { cn, initials } from "@/lib/utils";

const tints = [
  "bg-navy text-white",
  "bg-accent text-white",
  "bg-sky-100 text-sky-800",
  "bg-indigo-100 text-indigo-800",
  "bg-emerald-100 text-emerald-800",
];

export function Avatar({ name, size = "md", className }: { name: string; size?: "sm" | "md" | "lg"; className?: string }) {
  const hash = [...name].reduce((n, c) => n + c.charCodeAt(0), 0);
  const dims = size === "lg" ? "h-16 w-16 text-xl" : size === "sm" ? "h-9 w-9 text-sm" : "h-12 w-12 text-base";
  return (
    <span aria-hidden className={cn("inline-flex shrink-0 items-center justify-center rounded-full font-semibold", dims, tints[hash % tints.length], className)}>
      {initials(name)}
    </span>
  );
}
