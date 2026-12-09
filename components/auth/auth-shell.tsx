"use client";

import { motion } from "framer-motion";
import { Logo } from "@/components/tp/logo";
import { Card } from "@/components/tp/card";
import { DemoButton } from "@/components/demo/demo-panel";

export function AuthShell({ title, subtitle, children, footer, showDemo = false, wide = false }: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer: React.ReactNode;
  showDemo?: boolean;
  wide?: boolean;
}) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-canvas px-4 py-12">
      <div className="hero-gradient absolute inset-x-0 top-0 h-72" aria-hidden />
      <div className="grid-pattern absolute inset-x-0 top-0 h-72" aria-hidden />
      <div className="relative z-10 w-full">
        <div className="mb-6 flex justify-center">
          <Logo onDark />
        </div>
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className={`mx-auto w-full ${wide ? "max-w-2xl" : "max-w-md"}`}>
          <Card className="!p-8 shadow-lift sm:!p-10">
            <h1 className="text-3xl">{title}</h1>
            <p className="mt-2 text-base text-slate-600">{subtitle}</p>
            <div className="mt-8">{children}</div>
          </Card>
          <p className="mt-6 text-center text-base text-slate-600">{footer}</p>
        </motion.div>
      </div>
      {showDemo && <DemoButton />}
    </div>
  );
}
