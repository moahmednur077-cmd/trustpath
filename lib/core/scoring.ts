import type { CheckState, Reason, Risk, Status, VerificationOutcome } from "@/lib/types";
import { normalizeId, similarity } from "@/lib/core/text";

export interface LicenseExtraction {
  business_name: string;
  license_number: string;
  holder_name?: string | null;
  expiry_date?: string | null;
  issuing_body?: string | null;
  tamper_signals: string[];
}

export interface TranscriptExtraction {
  student_name: string;
  gpa: number;
  institution?: string | null;
  tamper_signals: string[];
}

export interface RegistryRow {
  license_number: string;
  business_name: string;
  holder_name: string | null;
  status: string;
  expires_on: string;
  issuing_body: string | null;
}

export interface Check {
  id: string;
  points: number;
  max: number;
  state: CheckState;
  text: string;
  /** Soft checks could not run (for example the document was unreadable). They do not create flags. */
  soft?: boolean;
  /** Derived checks fail only because another check failed. They are listed but do not create their own flag. */
  derived?: boolean;
  /** When true, the whole result is forced to high risk. */
  forceHigh?: boolean;
  kind: string;
}

export interface CheckSummary extends VerificationOutcome {
  flags: { risk: Risk; kind: string; reason: string }[];
}

/** Share of points awarded when a check cannot run because the document was unreadable. */
export const SOFT_RATIO = 0.8;

const soft = (max: number) => Math.round(max * SOFT_RATIO);

export function riskFromScore(score: number): Risk {
  if (score >= 80) return "low";
  if (score >= 50) return "medium";
  return "high";
}

function longDate(iso: string): string {
  return new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

// ---------------------------------------------------------------- consultant

export interface ConsultantCheckInput {
  form: { businessName: string; licenseNumber: string };
  /** null means the document could not be read automatically. */
  extraction: LicenseExtraction | null;
  registry: RegistryRow | null;
  today?: Date;
}

export function consultantChecks(input: ConsultantCheckInput): Check[] {
  const { form, extraction, registry } = input;
  const today = (input.today ?? new Date()).toISOString().slice(0, 10);
  const checks: Check[] = [];

  // 1. License exists in registry (40)
  if (registry) {
    checks.push({ id: "registry", kind: "registry", max: 40, points: 40, state: "pass", text: "We found this license number in the registry." });
  } else {
    checks.push({
      id: "registry", kind: "license_not_found", max: 40, points: 0, state: "fail", forceHigh: true,
      text: "We couldn't find this license number in the registry.",
    });
  }

  // 2. Business name matches the registry (20)
  if (!registry) {
    checks.push({ id: "name", kind: "business_name", max: 20, points: 0, state: "fail", derived: true, text: "We couldn't compare the business name because the license wasn't found." });
  } else {
    const sim = similarity(form.businessName, registry.business_name);
    if (sim >= 0.9) checks.push({ id: "name", kind: "business_name", max: 20, points: 20, state: "pass", text: "The business name matches the registry." });
    else if (sim >= 0.7) checks.push({ id: "name", kind: "business_name", max: 20, points: 10, state: "warn", text: "The business name is close to, but not exactly, the one in the registry." });
    else checks.push({ id: "name", kind: "business_name", max: 20, points: 0, state: "fail", text: "The business name differs from the registry." });
  }

  // 3. License not expired (15)
  if (!registry) {
    checks.push({ id: "expiry", kind: "license_expired", max: 15, points: 0, state: "fail", derived: true, text: "We couldn't confirm the license dates." });
  } else if (registry.status !== "active") {
    checks.push({ id: "expiry", kind: "license_expired", max: 15, points: 0, state: "fail", text: "The registry lists this license as not active." });
  } else if (registry.expires_on < today) {
    checks.push({ id: "expiry", kind: "license_expired", max: 15, points: 0, state: "fail", text: "This license appears to be expired." });
  } else {
    checks.push({ id: "expiry", kind: "license_expired", max: 15, points: 15, state: "pass", text: `The license is current and valid until ${longDate(registry.expires_on)}.` });
  }

  // 4. Form data matches the document (15)
  if (!extraction) {
    checks.push({ id: "form", kind: "form_mismatch", max: 15, points: soft(15), state: "warn", soft: true, text: "We couldn't read your document automatically, so we couldn't compare it with what you typed." });
  } else {
    const idMatch = normalizeId(form.licenseNumber) === normalizeId(extraction.license_number);
    const sim = similarity(form.businessName, extraction.business_name);
    if (idMatch && sim >= 0.9) checks.push({ id: "form", kind: "form_mismatch", max: 15, points: 15, state: "pass", text: "The details you typed match your document." });
    else if (idMatch && sim >= 0.7) checks.push({ id: "form", kind: "form_mismatch", max: 15, points: 7, state: "warn", text: "The business name you typed is slightly different from your document." });
    else checks.push({ id: "form", kind: "form_mismatch", max: 15, points: 0, state: "fail", text: "The details you typed don't match your document." });
  }

  // 5. Tamper signals (10)
  checks.push(tamperCheck(extraction?.tamper_signals ?? null, 10));
  return checks;
}

function tamperCheck(signals: string[] | null, max: number): Check {
  if (signals === null) {
    return { id: "tamper", kind: "tamper", max, points: soft(max), state: "warn", soft: true, text: "We couldn't check the document for edits automatically." };
  }
  if (signals.length === 0) {
    return { id: "tamper", kind: "tamper", max, points: max, state: "pass", text: "We found no signs that the document was edited." };
  }
  return { id: "tamper", kind: "tamper", max, points: 0, state: "fail", text: `The document shows signs of editing: ${signals[0].toLowerCase()}.` };
}

// ------------------------------------------------------------------- student

export interface StudentCheckInput {
  form: { fullName: string; gpa: number };
  extraction: TranscriptExtraction | null;
  hasDuplicate: boolean;
}

export function studentChecks(input: StudentCheckInput): Check[] {
  const { form, extraction } = input;
  const checks: Check[] = [];

  // 1. Name matches (30)
  if (!extraction) {
    checks.push({ id: "name", kind: "name_mismatch", max: 30, points: soft(30), state: "warn", soft: true, text: "We couldn't read your transcript automatically, so we couldn't compare your name." });
  } else {
    const sim = similarity(form.fullName, extraction.student_name);
    if (sim >= 0.9) checks.push({ id: "name", kind: "name_mismatch", max: 30, points: 30, state: "pass", text: "The name on the transcript matches your profile." });
    else if (sim >= 0.7) checks.push({ id: "name", kind: "name_mismatch", max: 30, points: 15, state: "warn", text: "The name on the transcript is close to your profile name but not identical." });
    else checks.push({ id: "name", kind: "name_mismatch", max: 30, points: 0, state: "fail", text: "The name on the transcript doesn't match your profile." });
  }

  // 2. GPA matches (30)
  if (!extraction) {
    checks.push({ id: "gpa", kind: "gpa_mismatch", max: 30, points: soft(30), state: "warn", soft: true, text: "We couldn't read your transcript automatically, so we couldn't compare your GPA." });
  } else {
    // Small epsilon so 3.70 vs 3.65 counts as exactly 0.05 apart despite floating-point noise.
    const diff = Math.round(Math.abs(form.gpa - extraction.gpa) * 1000) / 1000;
    if (diff <= 0.05) checks.push({ id: "gpa", kind: "gpa_mismatch", max: 30, points: 30, state: "pass", text: "The GPA on the transcript matches the GPA you entered." });
    else if (diff <= 0.3) checks.push({ id: "gpa", kind: "gpa_mismatch", max: 30, points: 15, state: "warn", text: `The GPA on the transcript (${extraction.gpa.toFixed(2)}) is a little different from the one you entered (${form.gpa.toFixed(2)}).` });
    else checks.push({ id: "gpa", kind: "gpa_mismatch", max: 30, points: 0, state: "fail", text: `The GPA on the transcript (${extraction.gpa.toFixed(2)}) doesn't match the one you entered (${form.gpa.toFixed(2)}).` });
  }

  // 3. Tamper signals (25)
  checks.push(tamperCheck(extraction?.tamper_signals ?? null, 25));

  // 4. Duplicate account (15)
  if (input.hasDuplicate) {
    checks.push({ id: "duplicate", kind: "duplicate_account", max: 15, points: 0, state: "fail", text: "Another account uses the same name and GPA, or the same document." });
  } else {
    checks.push({ id: "duplicate", kind: "duplicate_account", max: 15, points: 15, state: "pass", text: "We found no duplicate accounts." });
  }
  return checks;
}

// ------------------------------------------------------------------- summary

export function summarize(checks: Check[]): CheckSummary {
  const score = Math.max(0, Math.min(100, Math.round(checks.reduce((s, c) => s + c.points, 0))));
  let risk = riskFromScore(score);
  if (checks.some((c) => c.forceHigh)) risk = "high";

  const flags = checks
    .filter((c) => c.state !== "pass" && !c.soft && !c.derived)
    .map((c) => ({ risk: (c.state === "fail" ? "high" : "medium") as Risk, kind: c.kind, reason: c.text }));

  const hasHighFlag = flags.some((f) => f.risk === "high");
  const status: Status = risk === "low" && !hasHighFlag ? "verified" : "flagged";
  const reasons: Reason[] = checks.map((c) => ({ state: c.state, text: c.text }));
  const usedFallback = checks.some((c) => c.soft);
  return { score, risk, status, reasons, usedFallback, flags };
}
