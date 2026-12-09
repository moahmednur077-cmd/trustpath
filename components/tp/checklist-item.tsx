import { CircleAlert, CircleCheck, CircleX } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CheckState } from "@/lib/types";

const map = {
  pass: { Icon: CircleCheck, color: "text-ok", label: "Passed" },
  warn: { Icon: CircleAlert, color: "text-warn", label: "Needs a look" },
  fail: { Icon: CircleX, color: "text-danger", label: "Problem" },
} as const;

export function ChecklistItem({ state, text }: { state: CheckState; text: string }) {
  const { Icon, color, label } = map[state];
  return (
    <li className="flex items-start gap-3">
      <Icon className={cn("mt-0.5 h-5 w-5 shrink-0", color)} aria-hidden />
      <span className="text-base text-slate-700">
        <span className="sr-only">{label}: </span>
        {text}
      </span>
    </li>
  );
}
