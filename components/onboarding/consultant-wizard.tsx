"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Building2, FileText, Globe, Hash, MapPin, Pencil } from "lucide-react";
import { WizardFrame } from "@/components/onboarding/wizard-frame";
import { PrivacyNote } from "@/components/onboarding/privacy-note";
import { VerificationProgress } from "@/components/onboarding/verification-progress";
import { Field } from "@/components/auth/field";
import { Dropzone } from "@/components/tp/dropzone";
import { consultantDetailsSchema, type ConsultantDetails } from "@/lib/schemas";
import { apiFetch } from "@/lib/auth-client";
import { notify } from "@/lib/toast";
import type { VerificationOutcome } from "@/lib/types";

const STEPS = ["Business details", "Upload license", "Review and submit"];

export function ConsultantWizard() {
  const [step, setStep] = React.useState(0);
  const [file, setFile] = React.useState<File | null>(null);
  const [fileError, setFileError] = React.useState<string | null>(null);
  const [phase, setPhase] = React.useState<"form" | "verifying">("form");
  const [attempt, setAttempt] = React.useState(0);

  const form = useForm<ConsultantDetails>({
    resolver: zodResolver(consultantDetailsSchema),
    mode: "onTouched",
    defaultValues: { businessName: "", licenseNumber: "", officeAddress: "", website: "" },
  });
  const { register, trigger, getValues, formState: { errors } } = form;

  const run = React.useCallback(async (): Promise<VerificationOutcome> => {
    const v = getValues();
    const body = new FormData();
    body.set("businessName", v.businessName);
    body.set("licenseNumber", v.licenseNumber);
    body.set("officeAddress", v.officeAddress);
    body.set("website", v.website);
    body.set("file", file as File);
    return apiFetch<VerificationOutcome>("/api/onboarding/consultant", { method: "POST", body });
    // `attempt` makes a retry create a fresh runner.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file, getValues, attempt]);

  const onFail = React.useCallback((message: string) => {
    notify.error("We couldn't finish checking", message);
    setPhase("form");
    setAttempt((a) => a + 1);
  }, []);

  if (phase === "verifying") return <VerificationProgress key={attempt} run={run} onFail={onFail} />;

  async function next() {
    if (step === 0) {
      if (await trigger()) setStep(1);
    } else if (step === 1) {
      if (!file) return setFileError("Please upload your license first.");
      setFileError(null);
      setStep(2);
    } else {
      setPhase("verifying");
    }
  }

  const v = getValues();

  return (
    <WizardFrame
      title="Let's verify your business"
      subtitle="Three short steps. Students will see a verified badge once you pass."
      steps={STEPS}
      current={step}
      onBack={step > 0 ? () => setStep(step - 1) : undefined}
      onNext={next}
      nextLabel={step === 2 ? "Submit for verification" : "Continue"}
      nextDisabledReason={step === 1 && !file ? "Upload your license to continue." : undefined}
    >
      {step === 0 && (
        <div className="space-y-5">
          <Field label="Business name" placeholder="As shown on your license" autoComplete="organization" error={errors.businessName?.message} {...register("businessName")} />
          <Field label="License number" placeholder="For example LIC-12345" error={errors.licenseNumber?.message} {...register("licenseNumber")} />
          <Field label="Office address" placeholder="Your business office, not your home" autoComplete="street-address" error={errors.officeAddress?.message} {...register("officeAddress")} />
          <Field label="Website" placeholder="yourcompany.com" autoComplete="url" error={errors.website?.message} {...register("website")} />
          <PrivacyNote>We never ask for your home address, personal finances or personal social media.</PrivacyNote>
        </div>
      )}
      {step === 1 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-xl">Upload your business license</h2>
            <p className="mt-1 text-base text-slate-600">A clear photo or scan works best. We compare it with the official registry.</p>
          </div>
          <Dropzone file={file} onChange={(f) => { setFile(f); setFileError(null); }} error={fileError} label="Drag and drop your license here" />
        </div>
      )}
      {step === 2 && (
        <div className="space-y-5">
          <div>
            <h2 className="text-xl">Check everything looks right</h2>
            <p className="mt-1 text-base text-slate-600">You can change anything before you submit.</p>
          </div>
          <dl className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
            {[
              { icon: Building2, label: "Business name", value: v.businessName, goto: 0 },
              { icon: Hash, label: "License number", value: v.licenseNumber, goto: 0 },
              { icon: MapPin, label: "Office address", value: v.officeAddress, goto: 0 },
              { icon: Globe, label: "Website", value: v.website, goto: 0 },
              { icon: FileText, label: "License document", value: file?.name ?? "", goto: 1 },
            ].map((row) => (
              <div key={row.label} className="flex items-center gap-3 px-4 py-3.5">
                <row.icon className="h-5 w-5 shrink-0 text-slate-400" aria-hidden />
                <div className="min-w-0 flex-1">
                  <dt className="text-sm text-slate-500">{row.label}</dt>
                  <dd className="truncate text-base font-medium text-navy">{row.value}</dd>
                </div>
                <button type="button" onClick={() => setStep(row.goto)} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-medium text-accent hover:bg-accent-50">
                  <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit
                </button>
              </div>
            ))}
          </dl>
          <PrivacyNote>Your document is stored privately and only used to check your details.</PrivacyNote>
        </div>
      )}
    </WizardFrame>
  );
}
