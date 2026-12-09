"use client";

import * as React from "react";
import { Briefcase, Globe, GraduationCap, Lock, MessageCircle } from "lucide-react";
import { Card } from "@/components/tp/card";
import { Avatar } from "@/components/tp/avatar";
import { StatusBadge } from "@/components/tp/badge";
import { ButtonLink } from "@/components/tp/button";
import { HandshakeButton } from "@/components/dashboard/handshake-button";
import type { PublicCard } from "@/lib/types";

export function PublicFields({ card }: { card: PublicCard }) {
  if (card.consultant) {
    return (
      <ul className="space-y-1.5 text-sm text-slate-600">
        <li className="flex items-center gap-2"><Briefcase className="h-4 w-4 text-slate-400" aria-hidden />{card.consultant.businessName}</li>
        <li className="flex items-center gap-2"><Globe className="h-4 w-4 text-slate-400" aria-hidden />{card.consultant.website.replace(/^https?:\/\//, "")}</li>
      </ul>
    );
  }
  if (card.student && card.shared) {
    return (
      <ul className="space-y-1.5 text-sm text-slate-600">
        <li className="flex items-center gap-2">
          <GraduationCap className="h-4 w-4 text-slate-400" aria-hidden />
          {card.shared.gpa && card.student.gpa !== undefined ? <>GPA {card.student.gpa.toFixed(2)}</> : <NotShared label="GPA" />}
        </li>
        <li className="flex items-center gap-2">
          <Globe className="h-4 w-4 text-slate-400" aria-hidden />
          {card.shared.targetCountries && card.student.targetCountries ? <>Wants to study in {card.student.targetCountries.join(", ")}</> : <NotShared label="Target countries" />}
        </li>
      </ul>
    );
  }
  return null;
}

function NotShared({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-slate-400">
      <Lock className="h-3.5 w-3.5" aria-hidden /> {label} not shared
    </span>
  );
}

export function ProfileCard({ card }: { card: PublicCard }) {
  return (
    <Card interactive className="!p-5">
      <div className="flex items-start gap-4">
        <Avatar name={card.name} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h3 className="truncate text-lg font-semibold">{card.name}</h3>
            <StatusBadge status={card.status} risk={card.risk} />
          </div>
          <p className="mt-0.5 text-sm text-slate-500">
            {card.role === "consultant" ? "Consultant" : "Student"}
            {card.trustScore !== null && (
              <>
                {" · "}Trust score <span className="font-semibold tabular-nums text-navy">{card.trustScore}</span>
              </>
            )}
          </p>
          <div className="mt-3">
            <PublicFields card={card} />
          </div>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <ButtonLink href={`/chat/${card.id}`} variant="secondary" size="sm">
          <MessageCircle className="h-4 w-4" aria-hidden /> Message
        </ButtonLink>
        <HandshakeButton otherUserId={card.id} size="sm" />
      </div>
    </Card>
  );
}
