"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AppShell, useMe } from "@/components/app/app-shell";
import { ConsultantWizard } from "@/components/onboarding/consultant-wizard";
import { StudentWizard } from "@/components/onboarding/student-wizard";

function Gate() {
  const { me } = useMe();
  const router = useRouter();
  // Demo accounts and returning users who are already verified skip the wizard.
  React.useEffect(() => {
    if (me.onboarded) router.replace("/dashboard");
  }, [me.onboarded, router]);
  if (me.onboarded) return null;
  return me.role === "consultant" ? <ConsultantWizard /> : <StudentWizard defaultName={me.fullName} />;
}

export default function OnboardingPage() {
  return (
    <AppShell requireOnboarded={false}>
      <Gate />
    </AppShell>
  );
}
