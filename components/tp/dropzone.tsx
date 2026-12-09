"use client";

import * as React from "react";
import { FileText, ImageIcon, RefreshCw, Trash2, UploadCloud } from "lucide-react";
import { ACCEPTED_MIME, MAX_FILE_MB } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import { Button } from "@/components/tp/button";

function prettySize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function validateFile(file: File, maxMB = MAX_FILE_MB): string | null {
  if (!(ACCEPTED_MIME as readonly string[]).includes(file.type)) return "That file type isn't supported. Please use a JPG, PNG, WebP or PDF.";
  if (file.size > maxMB * 1024 * 1024) return `That file is too large. Please keep it under ${maxMB} MB.`;
  return null;
}

export function Dropzone({
  file,
  onChange,
  label = "Drag and drop your document here",
  hint = `JPG, PNG, WebP or PDF, up to ${MAX_FILE_MB} MB`,
  error,
  disabled,
}: {
  file: File | null;
  onChange: (file: File | null) => void;
  label?: string;
  hint?: string;
  error?: string | null;
  disabled?: boolean;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = React.useState(false);
  const [localError, setLocalError] = React.useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (file && file.type.startsWith("image/")) {
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
      return () => URL.revokeObjectURL(url);
    }
    setPreviewUrl(null);
  }, [file]);

  function pick(f: File | undefined | null) {
    if (!f) return;
    const problem = validateFile(f);
    setLocalError(problem);
    if (!problem) onChange(f);
  }

  const shownError = error ?? localError;

  if (file) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex h-40 w-full shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100 sm:h-28 sm:w-40">
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={previewUrl} alt="Preview of your uploaded document" className="h-full w-full object-cover" />
            ) : (
              <FileText className="h-10 w-10 text-slate-400" aria-hidden />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 truncate font-medium text-navy">
              {file.type.startsWith("image/") ? <ImageIcon className="h-4 w-4 shrink-0 text-accent" aria-hidden /> : <FileText className="h-4 w-4 shrink-0 text-accent" aria-hidden />}
              <span className="truncate">{file.name}</span>
            </p>
            <p className="mt-0.5 text-sm text-slate-500">{prettySize(file.size)}. Stored privately. Only used to check your details.</p>
            <div className="mt-3 flex gap-2">
              <Button variant="secondary" size="sm" disabled={disabled} onClick={() => inputRef.current?.click()}>
                <RefreshCw className="h-4 w-4" aria-hidden /> Replace
              </Button>
              <Button variant="ghost" size="sm" disabled={disabled} onClick={() => { setLocalError(null); onChange(null); }}>
                <Trash2 className="h-4 w-4" aria-hidden /> Remove
              </Button>
            </div>
          </div>
        </div>
        <input ref={inputRef} type="file" accept={ACCEPTED_MIME.join(",")} className="sr-only" tabIndex={-1} onChange={(e) => pick(e.target.files?.[0])} />
        {shownError && <p role="alert" className="mt-3 text-sm font-medium text-danger">{shownError}</p>}
      </div>
    );
  }

  return (
    <div>
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-label={label}
        aria-disabled={disabled}
        onClick={() => !disabled && inputRef.current?.click()}
        onKeyDown={(e) => {
          if (!disabled && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => { e.preventDefault(); if (!disabled) setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!disabled) pick(e.dataTransfer.files?.[0]);
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-12 text-center transition-all",
          dragging ? "border-accent bg-accent-50 scale-[1.01]" : "border-slate-300 bg-white hover:border-accent/60 hover:bg-slate-50",
          shownError && "border-red-300",
          disabled && "cursor-not-allowed opacity-60",
        )}
      >
        <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-50 text-accent">
          <UploadCloud className="h-7 w-7" aria-hidden />
        </span>
        <p className="text-lg font-semibold text-navy">{label}</p>
        <p className="mt-1 text-base text-slate-500">
          or <span className="font-medium text-accent">browse your files</span>
        </p>
        <p className="mt-3 text-sm text-slate-400">{hint}</p>
        <input ref={inputRef} type="file" accept={ACCEPTED_MIME.join(",")} className="sr-only" tabIndex={-1} onChange={(e) => pick(e.target.files?.[0])} />
      </div>
      {shownError && <p role="alert" className="mt-2 text-sm font-medium text-danger">{shownError}</p>}
    </div>
  );
}
