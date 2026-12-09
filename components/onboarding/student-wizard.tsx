"use client";

import * as React from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Check, Lock, Pencil } from "lucide-react";
import { WizardFrame } from "@/components/onboarding/wizard-frame";
import { PrivacyNote } from "@/components/onboarding/privacy-note";
import { VerificationProgress } from "@/components/onboarding/verification-progress";
import { Field } from "@/components/auth/field";
import { Dropzone } from "@/components/tp/dropzone";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { COUNTRIES, studentDetailsSchema } from "@/lib/schemas";
import { apiFetch } from "@/lib/auth-client";
import { notify } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { VerificationOutcome } from "@/lib/types";

const STEPS = ["About you", "Upload transcript", "Privacy"];
type In = z.input<typeof studentDetailsSchema>;
type Out = z.output<typeof studentDetailsSchema>;

const HOME_COUNTRIES = [...COUNTRIES, "Bangladesh", "Ghana", "India", "Kenya", "Nigeria", "Pakistan", "Philippines", "Vietnam", "Other"].sort();

export function StudentWizard({ defaultName }: { defaultName: string }) {
  const [step, setStep] = React.useState(0);
  const [file, setFile] = React.useState<File | null>(null);
  const [fileError, setFileError] = React.useState<string | null>(null);
  const [shareGpa, setShareGpa] = React.useState(false);
  const [shareTargets, setShareTargets] = React.useState(false);
  const [phase, setPhase] = React.useState<"form" | "verifying">("form");
  const [attempt, setAttempt] = React.useState(0);

  const form = useForm<In, unknown, Out>({
    resolver: zodResolver(studentDetailsSchema),
    mode: "onTouched",
    defaultValues: { fullName: defaultName, country: "", targetCountries: [], gpa: undefined },
  });
  const { register, control, trigger, getValues, formState: { errors } } = form;

  const run = React.useCallback(async (): Promise<VerificationOutcome> => {
    const v = getValues();
    const body = new FormData();
    body.set("fullName", String(v.fullName));
    body.set("country", String(v.country));
    body.set("targetCountries", JSON.stringify(v.targetCountries));
    body.set("gpa", String(v.gpa));
    body.set("shareGpa", String(shareGpa));
    body.set("shareTargetCountries", String(shareTargets));
    body.set("file", file as File);
    return apiFetch<VerificationOutcome>("/api/onboarding/student", { method: "POST", body });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file, getValues, shareGpa, shareTargets, attempt]);

  const onFail = React.useCallback((message: string) => {
    notify.error("We couldn't finish checking", message);
    setPhase("form");
    setAttempt((a) => a + 1);
  }, []);

  if (phase === "verifying") {
    return <VerificationProgress key={attempt} run={run} onFail={onFail} registryLabel="Comparing with your profile" />;
  }

  async function next() {
    if (step === 0) {
      if (await trigger()) setStep(1);
    } else if (step === 1) {
      if (!file) return setFileError("Please upload your transcript first.");
      setFileError(null);
      setStep(2);
    } else {
      setPhase("verifying");
    }
  }

  const toggles = [
    { id: "gpa", title: "Share GPA", text: "Consultants can see your GPA. Without this, it stays private.", checked: shareGpa, set: setShareGpa },
    { id: "targets", title: "Share target countries", text: "Consultants can see where you want to study, so they can offer relevant advice.", checked: shareTargets, set: setShareTargets },
  ];

  return (
    <WizardFrame
      title="Let's verify you"
      subtitle="Three short steps. You decide what consultants can see."
      steps={STEPS}
      current={step}
      onBack={step > 0 ? () => setStep(step - 1) : undefined}
      onNext={next}
      nextLabel={step === 2 ? "Submit for verification" : "Continue"}
      nextDisabledReason={step === 1 && !file ? "Upload your transcript to continue." : undefined}
    >
      {step === 0 && (
        <div className="space-y-5">
          <Field label="Full name" autoComplete="name" hint="Use the name on your transcript." error={errors.fullName?.message} {...register("fullName")} />
          <div>
            <Label htmlFor="country">Country you live in</Label>
            <select
              id="country"
              {...register("country")}
              className={cn(
                "h-12 w-full rounded-xl border bg-white px-4 text-base text-navy shadow-sm focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/30 focus-visible:ring-offset-0",
                errors.country ? "border-red-400" : "border-slate-200",
              )}
              defaultValue=""
            >
              <option value="" disabled>Choose your country</option>
              {HOME_COUNTRIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            {errors.country && <p role="alert" className="mt-1.5 text-sm font-medium text-danger">{errors.country.message}</p>}
          </div>
          <Controller
            control={control}
            name="targetCountries"
            render={({ field }) => (
              <fieldset>
                <legend className="mb-1.5 text-sm font-medium text-navy">Where do you want to study?</legend>
                <div className="flex flex-wrap gap-2">
                  {COUNTRIES.map((c) => {
                    const on = (field.value ?? []).includes(c);
                    return (
                      <button
                        key={c}
                        type="button"
                        aria-pressed={on}
                        onClick={() => field.onChange(on ? (field.value ?? []).filter((x) => x !== c) : [...(field.value ?? []), c])}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition",
                          on ? "border-accent bg-accent-50 text-accent-600" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300",
                        )}
                      >
                        {on && <Check className="h-3.5 w-3.5" aria-hidden />}
                        {c}
                      </button>
                    );
                  })}
                </div>
                {errors.targetCountries && <p role="alert" className="mt-1.5 text-sm font-medium text-danger">{errors.targetCountries.message as string}</p>}
              </fieldset>
            )}
          />
          <Field label="GPA" type="number" step="0.01" min="0" max="4" inputMode="decimal" placeholder="For example 3.60" hint="On a 4.0 scale." error={errors.gpa?.message} {...register("gpa")} />
        </div>
      )}
      {step === 1 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-xl">Upload your transcript</h2>
            <p className="mt-1 text-base text-slate-600">We compare the name and GPA on it with what you entered.</p>
          </div>
          <Dropzone file={file} onChange={(f) => { setFile(f); setFileError(null); }} error={fileError} label="Drag and drop your transcript here" />
        </div>
      )}
      {step === 2 && (
        <div className="space-y-5">
          <div>
            <h2 className="text-xl">You&apos;re in control</h2>
            <p className="mt-1 text-base text-slate-600">Choose what consultants can see. You can change this any time.</p>
          </div>
          <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
            {toggles.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-4 px-4 py-4">
                <div>
                  <Label htmlFor={`sw-${t.id}`} className="!mb-0.5 text-base">{t.title}</Label>
                  <p className="text-sm text-slate-500">{t.text}</p>
                </div>
                <Switch id={`sw-${t.id}`} checked={t.checked} onCheckedChange={t.set} />
              </li>
            ))}
            <li className="flex items-center justify-between gap-4 bg-slate-50/70 px-4 py-4">
              <div>
                <Label htmlFor="sw-contact" className="!mb-0.5 flex items-center gap-1.5 text-base">
                  Share contact details <Lock className="h-3.5 w-3.5 text-slate-400" aria-hidden />
                </Label>
                <p className="text-sm text-slate-500">Locked until Verified Handshake. Your email and phone stay hidden until you and a consultant shake hands.</p>
              </div>
              <Switch id="sw-contact" checked={false} disabled aria-label="Share contact details, locked until Verified Handshake" />
            </li>
          </ul>
          <p className="flex items-center gap-2 text-sm text-slate-500">
            <Pencil className="h-4 w-4" aria-hidden /> Your name, trust score and verified badge are always visible to consultants.
          </p>
          <PrivacyNote>Your transcript is stored privately and only used to check your details.</PrivacyNote>
        </div>
      )}
    </WizardFrame>
  );
}
