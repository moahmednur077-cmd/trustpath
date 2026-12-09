"use client";

import * as React from "react";
import Link from "next/link";
import { Globe, GraduationCap, Lock, Mail, Phone, Briefcase, MapPin } from "lucide-react";
import { Avatar } from "@/components/tp/avatar";
import { StatusBadge } from "@/components/tp/badge";
import { ScoreRing } from "@/components/tp/score-ring";
import type { PublicCard } from "@/lib/types";

function Row({ icon, children, muted }: { icon: React.ReactNode; children: React.ReactNode; muted?: boolean }) {
  return (
    <li className={`flex items-start gap-2.5 text-base ${muted ? "text-slate-400" : "text-slate-700"}`}>
      <span className="mt-0.5 shrink-0 text-slate-400 [&>svg]:h-4 [&>svg]:w-4">{icon}</span>
      <span className="min-w-0 break-words">{children}</span>
    </li>
  );
}

/** The other person's public card: only what they chose to share. */
export function PublicCardPanel({ card }: { card: PublicCard }) {
  return (
    <div className="space-y-5">
      <div className="flex flex-col items-center text-center">
        <Avatar name={card.name} size="lg" />
        <h2 className="mt-3 text-xl">{card.name}</h2>
        <p className="text-sm capitalize text-slate-500">{card.role}</p>
        <div className="mt-2">
          <StatusBadge status={card.status} risk={card.risk} />
        </div>
      </div>
      <div className="flex justify-center">
        <ScoreRing score={card.trustScore} risk={card.risk} size={132} caption="Trust score" />
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold uppercase tracking-wider text-slate-500">Shared with you</h3>
        <ul className="space-y-2.5">
          {card.consultant && (
            <>
              <Row icon={<Briefcase />}>{card.consultant.businessName}</Row>
              <Row icon={<MapPin />}>{card.consultant.officeAddress}</Row>
              <Row icon={<Globe />}>
                <a className="text-accent hover:underline" href={card.consultant.website} target="_blank" rel="noopener noreferrer">
                  {card.consultant.website.replace(/^https?:\/\//, "")}
                </a>
              </Row>
              <Row icon={<Lock />}>License {card.consultant.licenseNumber}</Row>
            </>
          )}
          {card.student && card.shared && (
            <>
              <Row icon={<GraduationCap />} muted={!card.shared.gpa}>
                {card.shared.gpa && card.student.gpa !== undefined ? `GPA ${card.student.gpa.toFixed(2)}` : "GPA not shared"}
              </Row>
              <Row icon={<Globe />} muted={!card.shared.targetCountries}>
                {card.shared.targetCountries && card.student.targetCountries ? `Wants to study in ${card.student.targetCountries.join(", ")}` : "Target countries not shared"}
              </Row>
              {card.shared.contact ? (
                <>
                  {card.student.contactEmail && <Row icon={<Mail />}>{card.student.contactEmail}</Row>}
                  {card.student.contactPhone && <Row icon={<Phone />}>{card.student.contactPhone}</Row>}
                </>
              ) : (
                <Row icon={<Lock />} muted>
                  Contact details unlock after a Verified Handshake
                </Row>
              )}
            </>
          )}
        </ul>
      </div>
      <p className="rounded-xl bg-canvas px-3.5 py-3 text-sm text-slate-500">
        You only see what {card.name.split(" ")[0]} chose to share. <Link href="/dashboard" className="font-medium text-accent hover:underline">Back to dashboard</Link>
      </p>
    </div>
  );
}
