import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, SearchX } from "lucide-react";
import { Logo } from "@/components/tp/logo";
import { Seal } from "@/components/tp/seal";
import { Avatar } from "@/components/tp/avatar";
import { StatusBadge } from "@/components/tp/badge";
import { getPublicProof, type ProofData } from "@/lib/server/handshake";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Verified handshake | TrustPath", robots: { index: false } };

async function load(code: string): Promise<{ proof: ProofData | null; unavailable: boolean }> {
  try {
    return { proof: await getPublicProof(code), unavailable: false };
  } catch {
    return { proof: null, unavailable: true };
  }
}

export default async function VerifyPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const { proof, unavailable } = await load(code);

  return (
    <div className="min-h-screen bg-canvas">
      <div className="hero-gradient relative overflow-hidden pb-28 pt-6 text-white">
        <div className="grid-pattern absolute inset-0" aria-hidden />
        <div className="relative mx-auto flex max-w-xl items-center justify-between px-5">
          <Logo onDark />
          <span className="text-sm text-white/70">Public proof</span>
        </div>
      </div>

      <main className="relative z-10 mx-auto -mt-20 max-w-xl px-5 pb-16">
        {proof ? (
          <div className="rounded-3xl border border-slate-200/70 bg-white p-6 text-center shadow-lift sm:p-9">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-ok text-white">
              <BadgeCheck className="h-9 w-9" aria-hidden />
            </span>
            <h1 className="mt-5 text-3xl sm:text-4xl">Verified handshake</h1>
            <p className="mt-2 text-base text-slate-600">These two people proved who they are, and verified each other on TrustPath.</p>

            <div className="mt-8 space-y-3 text-left">
              {[
                { name: proof.student.name, role: "Student", detail: null as string | null },
                { name: proof.consultant.name, role: "Consultant", detail: proof.consultant.businessName },
              ].map((p) => (
                <div key={p.role} className="flex items-center gap-4 rounded-2xl bg-canvas p-4">
                  <Avatar name={p.name} size="lg" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-lg font-semibold text-navy">{p.name}</p>
                    <p className="text-sm text-slate-500">{p.detail ? `${p.role} · ${p.detail}` : p.role}</p>
                    <div className="mt-1.5"><StatusBadge status="verified" /></div>
                  </div>
                </div>
              ))}
            </div>

            <p className="mt-8 text-base text-slate-600">
              Verified on <span className="font-semibold text-navy">{formatDate(proof.createdAt)}</span>
            </p>
            <div className="mt-6 flex justify-center"><Seal /></div>
            <p className="mt-6 text-xs text-slate-400">Proof code {proof.code}</p>
          </div>
        ) : (
          <div className="rounded-3xl border border-slate-200/70 bg-white p-9 text-center shadow-lift">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <SearchX className="h-8 w-8" aria-hidden />
            </span>
            <h1 className="mt-5 text-3xl">{unavailable ? "We can't check this right now" : "We couldn't find this handshake"}</h1>
            <p className="mt-2 text-base text-slate-600">
              {unavailable ? "Please try again in a moment." : "The link may be mistyped, or this proof doesn't exist. Ask the person who shared it to send it again."}
            </p>
          </div>
        )}
        <p className="mt-8 text-center text-sm text-slate-500">
          Want to verify before you trust? <Link href="/" className="font-semibold text-accent hover:underline">Learn about TrustPath</Link>
        </p>
      </main>
    </div>
  );
}
