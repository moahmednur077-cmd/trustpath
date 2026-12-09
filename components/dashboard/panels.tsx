"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { Flag as FlagIcon, Info, Lock, ShieldCheck, Users } from "lucide-react";
import { Card, CardHeader } from "@/components/tp/card";
import { ScoreRing } from "@/components/tp/score-ring";
import { StatusBadge } from "@/components/tp/badge";
import { ChecklistItem } from "@/components/tp/checklist-item";
import { FlagCard } from "@/components/tp/flag-card";
import { EmptyState } from "@/components/tp/empty-state";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { SkeletonList } from "@/components/tp/skeletons";
import { ProfileCard } from "@/components/dashboard/profile-card";
import { apiFetch, errorMessage, useApi } from "@/lib/auth-client";
import { notify } from "@/lib/toast";
import { fadeUp, stagger } from "@/lib/motion";
import type { MeDTO, PublicCard } from "@/lib/types";

const summaries = {
  verified: "You're verified. Others can see your badge and score.",
  flagged: "We found issues that need attention before you can shake hands.",
  pending: "Finish onboarding to get your trust score.",
} as const;

export function TrustCard({ me }: { me: MeDTO }) {
  return (
    <Card className="flex flex-col items-center text-center !p-8">
      <ScoreRing score={me.trustScore} risk={me.risk} size={220} />
      <div className="mt-6">
        <StatusBadge status={me.status} risk={me.risk} className="!px-4 !py-1.5 !text-base" />
      </div>
      <p className="mt-4 max-w-xs text-base text-slate-600">{summaries[me.status]}</p>
    </Card>
  );
}

export function WhyCard({ me }: { me: MeDTO }) {
  return (
    <Card>
      <CardHeader title="Why this score" hint="Each check below counts toward your trust score." />
      {me.reasons.length === 0 ? (
        <EmptyState icon={<ShieldCheck />} title="No checks yet" hint="Your reasons will show up here after verification." />
      ) : (
        <ul className="space-y-3.5">
          {me.reasons.map((r) => (
            <ChecklistItem key={r.text} state={r.state} text={r.text} />
          ))}
        </ul>
      )}
      {me.usedFallback && (
        <p className="mt-4 flex items-start gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm text-slate-500">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> Checked with basic rules because the document couldn&apos;t be read automatically.
        </p>
      )}
    </Card>
  );
}

export function FlagsPanel({ me }: { me: MeDTO }) {
  return (
    <Card>
      <CardHeader title="Warnings" hint="Flags are warnings to help you decide. They are never final verdicts." />
      {me.flags.length === 0 ? (
        <EmptyState icon={<FlagIcon />} title="All clear" hint="Nothing has been flagged on your profile or messages." />
      ) : (
        <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-3">
          {me.flags.map((f) => (
            <motion.div key={f.id} variants={fadeUp}>
              <FlagCard flag={f} />
            </motion.div>
          ))}
        </motion.div>
      )}
    </Card>
  );
}

export function PrivacyCard({ me, onChanged }: { me: MeDTO; onChanged: () => void }) {
  const [gpa, setGpa] = React.useState(me.consent?.gpa ?? false);
  const [targets, setTargets] = React.useState(me.consent?.targetCountries ?? false);
  const [saving, setSaving] = React.useState<string | null>(null);

  async function save(field: "shareGpa" | "shareTargetCountries", value: boolean, label: string) {
    const prev = field === "shareGpa" ? gpa : targets;
    (field === "shareGpa" ? setGpa : setTargets)(value);
    setSaving(field);
    try {
      await apiFetch("/api/me/consent", { method: "PATCH", json: { [field]: value } });
      notify.success(value ? `${label} is now shared` : `${label} is now private`);
      onChanged();
    } catch (e) {
      (field === "shareGpa" ? setGpa : setTargets)(prev);
      notify.error("Couldn't save your choice", errorMessage(e));
    } finally {
      setSaving(null);
    }
  }

  const unlocked = me.consent?.contactUnlocked ?? false;
  return (
    <Card>
      <CardHeader title="Your privacy" hint="Changes save instantly." />
      <ul className="divide-y divide-slate-100">
        <li className="flex items-center justify-between gap-4 py-3.5 first:pt-0">
          <div>
            <Label htmlFor="p-gpa" className="!mb-0.5 text-base">Share GPA</Label>
            <p className="text-sm text-slate-500">Consultants can see your GPA.</p>
          </div>
          <Switch id="p-gpa" checked={gpa} disabled={saving === "shareGpa"} onCheckedChange={(v) => save("shareGpa", v, "Your GPA")} />
        </li>
        <li className="flex items-center justify-between gap-4 py-3.5">
          <div>
            <Label htmlFor="p-targets" className="!mb-0.5 text-base">Share target countries</Label>
            <p className="text-sm text-slate-500">Consultants can see where you want to study.</p>
          </div>
          <Switch id="p-targets" checked={targets} disabled={saving === "shareTargetCountries"} onCheckedChange={(v) => save("shareTargetCountries", v, "Your target countries")} />
        </li>
        <li className="flex items-center justify-between gap-4 py-3.5 last:pb-0">
          <div>
            <Label htmlFor="p-contact" className="!mb-0.5 flex items-center gap-1.5 text-base">
              Share contact details <Lock className="h-3.5 w-3.5 text-slate-400" aria-hidden />
            </Label>
            <p className="text-sm text-slate-500">{unlocked ? "Unlocked for people you've shaken hands with." : "Locked until Verified Handshake."}</p>
          </div>
          <Switch id="p-contact" checked={unlocked} disabled aria-label="Share contact details, locked until Verified Handshake" />
        </li>
      </ul>
    </Card>
  );
}

export function Directory({ role }: { role: MeDTO["role"] }) {
  const { data, loading, error, reload } = useApi<{ people: PublicCard[] }>("/api/directory");
  const title = role === "student" ? "Consultants" : "Students";
  return (
    <section aria-labelledby="dir-title">
      <div className="mb-4 flex items-end justify-between">
        <div>
          <h2 id="dir-title" className="text-2xl">{title}</h2>
          <p className="text-base text-slate-500">{role === "student" ? "Check who you're talking to before you share anything." : "Students who shared only what they chose to."}</p>
        </div>
      </div>
      {loading ? (
        <SkeletonList rows={3} />
      ) : error ? (
        <EmptyState icon={<Users />} title="We couldn't load the list" hint={error} action={<button type="button" onClick={reload} className="text-sm font-semibold text-accent hover:underline">Try again</button>} />
      ) : !data || data.people.length === 0 ? (
        <EmptyState icon={<Users />} title={`No ${title.toLowerCase()} yet`} hint="New verified profiles will show up here." />
      ) : (
        <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-4">
          {data.people.map((p) => (
            <motion.div key={p.id} variants={fadeUp}>
              <ProfileCard card={p} />
            </motion.div>
          ))}
        </motion.div>
      )}
    </section>
  );
}
