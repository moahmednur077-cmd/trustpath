import { ArrowRight, Flag, Handshake, Lock, ScanSearch, Sparkles, Users } from "lucide-react";
import { Hero } from "@/components/landing/hero";
import { Reveal, RevealGroup, RevealItem } from "@/components/landing/reveal";
import { Card } from "@/components/tp/card";
import { Logo } from "@/components/tp/logo";
import { DemoButton } from "@/components/demo/demo-panel";

const steps = [
  { icon: ScanSearch, title: "Verify", text: "Upload one document. We read it, check it against the registry, and give you a clear trust score." },
  { icon: Flag, title: "Flag", text: "Chat as normal. We warn both sides about pressure, guarantees and requests for passwords." },
  { icon: Handshake, title: "Handshake", text: "When both sides are verified, shake hands and get a QR code anyone can check." },
];

const why = [
  { icon: Users, title: "Two-sided trust", text: "Students check consultants and consultants check students. Nobody is trusted on their word alone." },
  { icon: Lock, title: "You control your data", text: "Share your GPA or target countries only if you choose. Contact details stay locked until you shake hands." },
  { icon: Sparkles, title: "AI that explains itself", text: "Every score and every warning comes with a plain reason. Warnings help you decide. They are never verdicts." },
];

export default function LandingPage() {
  return (
    <div className="bg-canvas">
      <Hero />

      <section className="mx-auto max-w-6xl px-4 py-24 sm:px-6" aria-labelledby="how">
        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-wider text-accent">How it works</p>
          <h2 id="how" className="mt-3 text-4xl font-semibold md:text-5xl">Three steps to a meeting you can trust</h2>
        </Reveal>
        <RevealGroup className="relative mt-14 grid gap-6 md:grid-cols-3">
          {steps.map((s, i) => (
            <RevealItem key={s.title}>
              <Card interactive className="relative h-full">
                <div className="mb-5 flex items-center justify-between">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-navy text-white">
                    <s.icon className="h-6 w-6" aria-hidden />
                  </span>
                  <span className="text-5xl font-semibold text-slate-100" aria-hidden>{i + 1}</span>
                </div>
                <h3 className="text-2xl">{s.title}</h3>
                <p className="mt-2 text-base text-slate-600">{s.text}</p>
                {i < steps.length - 1 && (
                  <ArrowRight className="absolute -right-5 top-1/2 hidden h-6 w-6 -translate-y-1/2 text-slate-300 md:block" aria-hidden />
                )}
              </Card>
            </RevealItem>
          ))}
        </RevealGroup>
      </section>

      <section className="border-y border-slate-200/70 bg-white py-24" aria-labelledby="why">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <Reveal className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold uppercase tracking-wider text-accent">Why TrustPath</p>
            <h2 id="why" className="mt-3 text-4xl font-semibold md:text-5xl">Built so both sides feel safe</h2>
          </Reveal>
          <RevealGroup className="mt-14 grid gap-6 md:grid-cols-3">
            {why.map((w) => (
              <RevealItem key={w.title}>
                <Card interactive className="h-full bg-canvas/60">
                  <span className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-50 text-accent">
                    <w.icon className="h-6 w-6" aria-hidden />
                  </span>
                  <h3 className="text-xl">{w.title}</h3>
                  <p className="mt-2 text-base text-slate-600">{w.text}</p>
                </Card>
              </RevealItem>
            ))}
          </RevealGroup>
        </div>
      </section>

      <footer className="hero-gradient text-white">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-12 sm:px-6 md:flex-row md:items-center">
          <div>
            <Logo onDark />
            <p className="mt-3 text-base text-white/70">Verify before you trust. Both sides.</p>
          </div>
          <p className="text-sm text-white/60">Built for students and consultants who want to meet with confidence.</p>
        </div>
      </footer>
      <DemoButton />
    </div>
  );
}
