"use client";

import * as React from "react";
import Link from "next/link";
import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Briefcase, Check, GraduationCap } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { Field } from "@/components/auth/field";
import { Button } from "@/components/tp/button";
import { signupSchema, type SignupInput } from "@/lib/schemas";
import { apiFetch, errorMessage, signInWithPassword } from "@/lib/auth-client";
import { notify } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type { Role } from "@/lib/types";

const roles: { value: Role; title: string; text: string; icon: typeof Briefcase }[] = [
  { value: "student", title: "I'm a student", text: "Applying for a scholarship abroad", icon: GraduationCap },
  { value: "consultant", title: "I'm a consultant", text: "Advising students on applications", icon: Briefcase },
];

function SignupForm() {
  const router = useRouter();
  const params = useSearchParams();
  const initial: Role = params.get("role") === "consultant" ? "consultant" : "student";
  const [loading, setLoading] = React.useState(false);
  const { register, handleSubmit, control, formState: { errors } } = useForm<SignupInput>({
    resolver: zodResolver(signupSchema),
    mode: "onTouched",
    defaultValues: { role: initial, fullName: "", email: "", password: "" },
  });

  async function onSubmit(values: SignupInput) {
    setLoading(true);
    try {
      await apiFetch("/api/auth/signup", { method: "POST", json: values });
      await signInWithPassword(values.email, values.password);
      notify.success("Account created", "Let's get you verified.");
      router.push("/onboarding");
    } catch (e) {
      notify.error("Couldn't create your account", errorMessage(e));
      setLoading(false);
    }
  }

  return (
    <AuthShell
      wide
      title="Create your account"
      subtitle="It takes about two minutes. You choose what you share."
      footer={<>Already have an account? <Link href="/login" className="font-semibold text-accent hover:underline">Sign in</Link></>}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
        <Controller
          control={control}
          name="role"
          render={({ field }) => (
            <fieldset>
              <legend className="mb-2 text-sm font-medium text-navy">I am joining as</legend>
              <div className="grid gap-3 sm:grid-cols-2" role="radiogroup">
                {roles.map((r) => {
                  const selected = field.value === r.value;
                  return (
                    <button
                      key={r.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => field.onChange(r.value)}
                      className={cn(
                        "relative flex items-start gap-4 rounded-2xl border-2 p-5 text-left transition-all",
                        selected ? "border-accent bg-accent-50 shadow-sm" : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-sm",
                      )}
                    >
                      <span className={cn("flex h-12 w-12 shrink-0 items-center justify-center rounded-xl", selected ? "bg-accent text-white" : "bg-slate-100 text-navy")}>
                        <r.icon className="h-6 w-6" aria-hidden />
                      </span>
                      <span>
                        <span className="block text-lg font-semibold text-navy">{r.title}</span>
                        <span className="mt-0.5 block text-sm text-slate-600">{r.text}</span>
                      </span>
                      {selected && (
                        <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-accent text-white">
                          <Check className="h-4 w-4" aria-hidden />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          )}
        />
        <Field label="Full name" autoComplete="name" placeholder="As it appears on your documents" error={errors.fullName?.message} {...register("fullName")} />
        <Field label="Email" type="email" autoComplete="email" placeholder="you@example.com" error={errors.email?.message} {...register("email")} />
        <Field label="Password" type="password" autoComplete="new-password" placeholder="At least 8 characters" hint="Use at least 8 characters." error={errors.password?.message} {...register("password")} />
        <Button type="submit" size="lg" className="w-full" loading={loading}>Create account</Button>
      </form>
    </AuthShell>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-canvas" aria-busy />}>
      <SignupForm />
    </Suspense>
  );
}
