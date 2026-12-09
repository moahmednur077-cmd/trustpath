"use client";

import * as React from "react";
import Link from "next/link";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export const buttonStyles = cva(
  "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-xl font-medium transition-all duration-150 active:scale-[.98] disabled:pointer-events-none disabled:opacity-55",
  {
    variants: {
      variant: {
        primary: "bg-navy text-white shadow-sm hover:bg-navy-700 hover:shadow-md",
        accent: "bg-accent text-white shadow-sm hover:bg-accent-600 hover:shadow-md",
        secondary: "border border-slate-200 bg-white text-navy shadow-sm hover:border-slate-300 hover:bg-slate-50",
        ghost: "text-navy hover:bg-navy/5",
        onDark: "bg-white text-navy shadow-sm hover:bg-slate-100",
        outlineOnDark: "border border-white/30 bg-white/5 text-white hover:bg-white/15",
        danger: "bg-danger text-white hover:bg-red-700",
      },
      size: {
        sm: "h-9 px-3.5 text-sm",
        md: "h-11 px-5 text-base",
        lg: "h-14 px-7 text-lg",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonStyles> {
  loading?: boolean;
  /** Plain-language reason shown in a tooltip when the button is disabled. */
  disabledReason?: string;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, loading, disabledReason, disabled, children, type = "button", ...props }, ref) => {
    const isDisabled = Boolean(disabled || loading);
    const button = (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        className={cn(buttonStyles({ variant, size }), className)}
        {...props}
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        {children}
      </button>
    );

    if (disabled && disabledReason && !loading) {
      return (
        <Tooltip>
          <TooltipTrigger asChild>
            <span tabIndex={0} className="inline-flex cursor-not-allowed rounded-xl" aria-label={disabledReason}>
              {button}
            </span>
          </TooltipTrigger>
          <TooltipContent>{disabledReason}</TooltipContent>
        </Tooltip>
      );
    }
    return button;
  },
);
Button.displayName = "Button";

export interface ButtonLinkProps
  extends Omit<React.ComponentProps<typeof Link>, "className">,
    VariantProps<typeof buttonStyles> {
  className?: string;
}

export function ButtonLink({ className, variant, size, ...props }: ButtonLinkProps) {
  return <Link className={cn(buttonStyles({ variant, size }), className)} {...props} />;
}
