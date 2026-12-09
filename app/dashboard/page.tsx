"use client";

import { AppShell, useMe } from "@/components/app/app-shell";
import { Directory, FlagsPanel, PrivacyCard, TrustCard, WhyCard } from "@/components/dashboard/panels";

function Dashboard() {
  const { me, reload } = useMe();
  const first = me.fullName.split(" ")[0];
  return (
    <div>
      <div className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-wider text-accent">{me.role === "student" ? "Student dashboard" : "Consultant dashboard"}</p>
        <h1 className="mt-1 text-3xl md:text-4xl">Hello, {first}</h1>
      </div>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="space-y-6">
          <TrustCard me={me} />
          <WhyCard me={me} />
          <FlagsPanel me={me} />
          {me.role === "student" && <PrivacyCard me={me} onChanged={reload} />}
        </div>
        <Directory role={me.role} />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <AppShell>
      <Dashboard />
    </AppShell>
  );
}
