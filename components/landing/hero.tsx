"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { BadgeCheck, Briefcase, GraduationCap, ShieldCheck } from "lucide-react";
import { ButtonLink } from "@/components/tp/button";
import { Logo } from "@/components/tp/logo";
import { ScoreRing } from "@/components/tp/score-ring";
import { Avatar } from "@/components/tp/avatar";
import { fadeUp, stagger } from "@/lib/motion";

export function Hero() {
  return (
    <section className="hero-gradient relative overflow-hidden text-white">
      <div className="grid-pattern absolute inset-0" aria-hidden />
      <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
        <header className="flex h-20 items-center justify-between">
          <Logo onDark />
          <nav className="flex items-center gap-2" aria-label="Account">
            <Link href="/login" className="rounded-xl px-4 py-2 text-base font-medium text-white/85 transition hover:bg-white/10 hover:text-white">
              Log in
            </Link>
            <ButtonLink href="/signup" variant="outlineOnDark" size="sm">
              Sign up
            </ButtonLink>
          </nav>
        </header>

        <div className="grid items-center gap-12 pb-24 pt-12 lg:grid-cols-[1.15fr_.85fr] lg:pb-32 lg:pt-20">
          <motion.div variants={stagger} initial="hidden" animate="show">
            <motion.p variants={fadeUp} className="mb-5 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-sm font-medium text-white/90 ring-1 ring-inset ring-white/20">
              <ShieldCheck className="h-4 w-4" aria-hidden /> Two-sided verification for scholarship applicants
            </motion.p>
            <motion.h1 variants={fadeUp} className="text-balance text-5xl font-semibold leading-[1.05] tracking-tight text-white md:text-6xl lg:text-7xl">
              Verify before you trust. <span className="text-[#8DB0FF]">Both sides.</span>
            </motion.h1>
            <motion.p variants={fadeUp} className="mt-6 max-w-xl text-lg text-white/75 md:text-xl">
              Students and consultants prove who they are, and share only what they choose to.
            </motion.p>
            <motion.div variants={fadeUp} className="mt-10 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href="/signup?role=student" variant="onDark" size="lg">
                <GraduationCap className="h-5 w-5" aria-hidden /> I&apos;m a student
              </ButtonLink>
              <ButtonLink href="/signup?role=consultant" variant="outlineOnDark" size="lg">
                <Briefcase className="h-5 w-5" aria-hidden /> I&apos;m a consultant
              </ButtonLink>
            </motion.div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ delay: 0.35, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="relative mx-auto w-full max-w-sm"
            aria-hidden
          >
            <div className="absolute -inset-6 rounded-[2rem] bg-accent/30 blur-3xl" />
            <div className="relative rounded-3xl bg-white p-6 text-slate-700 shadow-2xl ring-1 ring-white/40">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-navy">Handshake ready</p>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-3 py-1 text-sm font-medium text-green-700 ring-1 ring-inset ring-green-600/20">
                  <BadgeCheck className="h-4 w-4" /> Both verified
                </span>
              </div>
              <div className="my-5 flex justify-center">
                <ScoreRing score={96} risk="low" size={168} delay={0.8} />
              </div>
              <div className="space-y-2.5">
                {[
                  { name: "Daniel Mensah", role: "Student" },
                  { name: "Amara Okafor", role: "Consultant" },
                ].map((p) => (
                  <div key={p.name} className="flex items-center gap-3 rounded-xl bg-canvas p-3">
                    <Avatar name={p.name} size="sm" />
                    <div className="flex-1 leading-tight">
                      <p className="text-sm font-semibold text-navy">{p.name}</p>
                      <p className="text-xs text-slate-500">{p.role}</p>
                    </div>
                    <BadgeCheck className="h-5 w-5 text-ok" />
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
