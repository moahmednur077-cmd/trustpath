import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(({ className, invalid, ...props }, ref) => (
  <input
    ref={ref}
    aria-invalid={invalid || undefined}
    className={cn(
      "h-12 w-full rounded-xl border bg-white px-4 text-base text-navy shadow-sm transition placeholder:text-slate-400",
      "focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/30 focus-visible:ring-offset-0",
      "disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500",
      invalid ? "border-red-400" : "border-slate-200 hover:border-slate-300",
      className,
    )}
    {...props}
  />
));
Input.displayName = "Input";
