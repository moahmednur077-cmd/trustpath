import * as React from "react";
import { Label } from "@/components/ui/label";
import { Input, type InputProps } from "@/components/ui/input";

export const Field = React.forwardRef<HTMLInputElement, InputProps & { label: string; error?: string; hint?: string }>(
  ({ label, error, hint, id, ...props }, ref) => {
    const fieldId = id ?? props.name ?? label;
    return (
      <div>
        <Label htmlFor={fieldId}>{label}</Label>
        <Input ref={ref} id={fieldId} invalid={Boolean(error)} aria-describedby={error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined} {...props} />
        {error ? (
          <p id={`${fieldId}-error`} role="alert" className="mt-1.5 text-sm font-medium text-danger">{error}</p>
        ) : hint ? (
          <p id={`${fieldId}-hint`} className="mt-1.5 text-sm text-slate-500">{hint}</p>
        ) : null}
      </div>
    );
  },
);
Field.displayName = "Field";
