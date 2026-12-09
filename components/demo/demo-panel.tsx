"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Briefcase, FlaskConical, GraduationCap, RotateCcw } from "lucide-react";
import { motion } from "framer-motion";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/tp/button";
import { Badge } from "@/components/tp/badge";
import { Avatar } from "@/components/tp/avatar";
import { adoptSession, apiFetch, errorMessage } from "@/lib/auth-client";
import { notify } from "@/lib/toast";
import { DEMO_ACCOUNTS } from "@/lib/core/demo-data";
import { fadeUp, stagger } from "@/lib/motion";

export function DemoButton() {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [confirmReset, setConfirmReset] = React.useState(false);
  const [resetting, setResetting] = React.useState(false);

  async function login(key: string) {
    setBusy(key);
    try {
      const tokens = await apiFetch<{ access_token: string; refresh_token: string }>("/api/auth/demo-login", { method: "POST", json: { key } });
      await adoptSession(tokens);
      notify.success("Signed in to the demo account");
      setOpen(false);
      router.push("/dashboard");
    } catch (e) {
      notify.error("Couldn't open the demo account", errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  async function reset() {
    setResetting(true);
    try {
      await apiFetch("/api/demo/reset", { method: "POST" });
      notify.success("Demo data is back to its starting point");
      setConfirmReset(false);
    } catch (e) {
      notify.error("Couldn't reset the demo data", errorMessage(e));
    } finally {
      setResetting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setConfirmReset(false); }}>
      <DialogTrigger asChild>
        <motion.button
          type="button"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          className="fixed bottom-5 right-5 z-40 inline-flex h-12 items-center gap-2 rounded-full bg-accent px-5 text-base font-semibold text-white shadow-lift transition hover:bg-accent-600 active:scale-95"
        >
          <FlaskConical className="h-5 w-5" aria-hidden /> Demo
        </motion.button>
      </DialogTrigger>
      <DialogContent side="right" className="overflow-y-auto">
        <DialogTitle>Try TrustPath in one click</DialogTitle>
        <DialogDescription>Pick a prepared account. Each one shows a different part of the product.</DialogDescription>

        <motion.ul variants={stagger} initial="hidden" animate="show" className="mt-6 space-y-3">
          {DEMO_ACCOUNTS.map((a) => (
            <motion.li key={a.key} variants={fadeUp} className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <Avatar name={a.fullName} />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 font-semibold text-navy">
                  {a.label}
                  <Badge tone={a.expected.status === "verified" ? "ok" : "danger"}>{a.expected.status === "verified" ? "Verified" : "Flagged"}</Badge>
                </p>
                <p className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-500">
                  {a.role === "consultant" ? <Briefcase className="h-3.5 w-3.5" aria-hidden /> : <GraduationCap className="h-3.5 w-3.5" aria-hidden />}
                  {a.fullName}
                </p>
                <p className="mt-1 text-sm text-slate-600">{a.description}</p>
              </div>
              <Button size="sm" loading={busy === a.key} disabled={busy !== null} onClick={() => login(a.key)}>
                Log in
              </Button>
            </motion.li>
          ))}
        </motion.ul>

        <div className="mt-6 border-t border-slate-200 pt-5">
          {confirmReset ? (
            <div className="rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-600/20">
              <p className="text-base font-medium text-amber-900">Reset the demo?</p>
              <p className="mt-1 text-sm text-amber-800">This restores the four accounts, their documents, chats, warnings and handshakes to the starting point.</p>
              <div className="mt-3 flex gap-2">
                <Button size="sm" loading={resetting} onClick={reset}>Yes, reset</Button>
                <Button size="sm" variant="ghost" disabled={resetting} onClick={() => setConfirmReset(false)}>Cancel</Button>
              </div>
            </div>
          ) : (
            <Button variant="secondary" onClick={() => setConfirmReset(true)}>
              <RotateCcw className="h-4 w-4" aria-hidden /> Reset demo data
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
