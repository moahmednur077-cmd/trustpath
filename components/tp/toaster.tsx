"use client";

import { Toaster as Sonner } from "sonner";

export function Toaster() {
  return (
    <Sonner
      position="top-center"
      richColors={false}
      toastOptions={{
        classNames: {
          toast: "!rounded-2xl !border !border-slate-200 !bg-white !px-4 !py-3.5 !text-base !text-navy !shadow-lift",
          title: "!font-semibold",
          description: "!text-slate-500",
          success: "[&_[data-icon]]:!text-ok",
          error: "!border-red-200 [&_[data-icon]]:!text-danger",
        },
      }}
    />
  );
}
