import { describe, expect, it } from "vitest";
import { consultantChecks, riskFromScore, studentChecks, summarize, type RegistryRow } from "@/lib/core/scoring";
import { DEMO_ACCOUNTS, DEMO_REGISTRY } from "@/lib/core/demo-data";
import { similarity } from "@/lib/core/text";

const today = new Date("2026-12-09T00:00:00Z");
const reg = (n: string) => DEMO_REGISTRY.find((r) => r.license_number === n) ?? null;

function consultant(overrides: Partial<Parameters<typeof consultantChecks>[0]> = {}) {
  const a = DEMO_ACCOUNTS[0];
  return consultantChecks({
    form: { businessName: a.consultant!.businessName, licenseNumber: a.consultant!.licenseNumber },
    extraction: a.licenseExtraction!,
    registry: reg("LIC-48213"),
    today,
    ...overrides,
  });
}

describe("risk bands", () => {
  it("maps score to low, medium and high", () => {
    expect(riskFromScore(100)).toBe("low");
    expect(riskFromScore(80)).toBe("low");
    expect(riskFromScore(79)).toBe("medium");
    expect(riskFromScore(50)).toBe("medium");
    expect(riskFromScore(49)).toBe("high");
    expect(riskFromScore(0)).toBe("high");
  });
});

describe("seeded demo accounts produce their documented outcomes", () => {
  for (const a of DEMO_ACCOUNTS) {
    it(`${a.label}: ${a.expected.score} / ${a.expected.risk} / ${a.expected.status}`, () => {
      const checks =
        a.role === "consultant"
          ? consultantChecks({
              form: { businessName: a.consultant!.businessName, licenseNumber: a.consultant!.licenseNumber },
              extraction: a.licenseExtraction!,
              registry: DEMO_REGISTRY.find((r) => r.license_number === a.consultant!.licenseNumber) ?? null,
              today,
            })
          : studentChecks({ form: { fullName: a.fullName, gpa: a.student!.gpa }, extraction: a.transcriptExtraction!, hasDuplicate: false });
      const s = summarize(checks);
      expect(s.score).toBe(a.expected.score);
      expect(s.risk).toBe(a.expected.risk);
      expect(s.status).toBe(a.expected.status);
    });
  }
});

describe("consultant checks", () => {
  it("awards 100 points for a clean, registered consultant", () => {
    const s = summarize(consultant());
    expect(s.score).toBe(100);
    expect(s.flags).toHaveLength(0);
    expect(s.reasons.every((r) => r.state === "pass")).toBe(true);
  });

  it("forces high risk and a flag when the license is not in the registry", () => {
    const s = summarize(consultant({ registry: null }));
    expect(s.risk).toBe("high");
    expect(s.status).toBe("flagged");
    expect(s.flags.map((f) => f.kind)).toContain("license_not_found");
    // derived failures are listed in reasons but do not create extra flags
    expect(s.flags.map((f) => f.kind)).not.toContain("business_name");
  });

  it("fails an expired license", () => {
    const expired: RegistryRow = { ...reg("LIC-48213")!, expires_on: "2025-01-01" };
    const s = summarize(consultant({ registry: expired }));
    expect(s.reasons.some((r) => r.state === "fail" && /expired/i.test(r.text))).toBe(true);
    expect(s.score).toBe(85);
    expect(s.status).toBe("flagged");
  });

  it("fails a license the registry marks as not active", () => {
    const s = summarize(consultant({ registry: { ...reg("LIC-48213")!, status: "suspended" } }));
    expect(s.flags.map((f) => f.kind)).toContain("license_expired");
  });

  it("warns on a slightly different business name", () => {
    const s = summarize(consultant({ form: { businessName: "Northbridge Education Consulting", licenseNumber: "LIC-48213" } }));
    expect(s.reasons.some((r) => r.state === "warn" && /close to/i.test(r.text))).toBe(true);
  });

  it("fails when the form does not match the document", () => {
    const a = DEMO_ACCOUNTS[0];
    const s = summarize(consultant({ extraction: { ...a.licenseExtraction!, license_number: "LIC-00001", business_name: "Other Co" } }));
    expect(s.flags.map((f) => f.kind)).toContain("form_mismatch");
  });

  it("flags tamper signals with the first signal in the reason", () => {
    const a = DEMO_ACCOUNTS[0];
    const s = summarize(consultant({ extraction: { ...a.licenseExtraction!, tamper_signals: ["Edited date field"] } }));
    const flag = s.flags.find((f) => f.kind === "tamper");
    expect(flag?.reason).toContain("edited date field");
    expect(s.score).toBe(90);
    expect(s.status).toBe("flagged"); // a high flag blocks Verified even at a low-risk score
  });

  it("falls back to basic rules when the document can't be read", () => {
    const s = summarize(consultant({ extraction: null }));
    expect(s.usedFallback).toBe(true);
    expect(s.score).toBe(95);
    expect(s.flags).toHaveLength(0); // unreadable is not an accusation
    expect(s.reasons.filter((r) => r.state === "warn")).toHaveLength(2);
    expect(s.status).toBe("verified");
  });

  it("matches license numbers regardless of spacing and case", () => {
    const a = DEMO_ACCOUNTS[0];
    const s = summarize(consultant({ extraction: { ...a.licenseExtraction!, license_number: "lic 48213" } }));
    expect(s.reasons.every((r) => r.state === "pass")).toBe(true);
  });
});

describe("student checks", () => {
  const base = { form: { fullName: "Daniel Mensah", gpa: 3.7 }, hasDuplicate: false };
  const extraction = { student_name: "Daniel Mensah", gpa: 3.7, tamper_signals: [] as string[] };

  it("awards 100 for a matching transcript", () => {
    expect(summarize(studentChecks({ ...base, extraction })).score).toBe(100);
  });

  it("allows a 0.05 GPA difference", () => {
    expect(summarize(studentChecks({ ...base, extraction: { ...extraction, gpa: 3.65 } })).score).toBe(100);
  });

  it("warns on a small GPA difference and fails on a large one", () => {
    const small = summarize(studentChecks({ ...base, extraction: { ...extraction, gpa: 3.5 } }));
    expect(small.score).toBe(85);
    expect(small.reasons.some((r) => r.state === "warn")).toBe(true);
    const big = summarize(studentChecks({ ...base, extraction: { ...extraction, gpa: 2.9 } }));
    expect(big.flags.map((f) => f.kind)).toContain("gpa_mismatch");
    expect(big.status).toBe("flagged");
  });

  it("fails when the name on the transcript is different", () => {
    const s = summarize(studentChecks({ ...base, extraction: { ...extraction, student_name: "Someone Else" } }));
    expect(s.flags.map((f) => f.kind)).toContain("name_mismatch");
  });

  it("flags a duplicate account", () => {
    const s = summarize(studentChecks({ ...base, extraction, hasDuplicate: true }));
    expect(s.score).toBe(85);
    expect(s.flags.map((f) => f.kind)).toContain("duplicate_account");
    expect(s.status).toBe("flagged");
  });

  it("falls back without an extraction and stays verifiable", () => {
    const s = summarize(studentChecks({ ...base, extraction: null }));
    expect(s.usedFallback).toBe(true);
    expect(s.score).toBe(83);
    expect(s.risk).toBe("low");
    expect(s.flags).toHaveLength(0);
  });

  it("ignores word order and accents in names", () => {
    expect(similarity("Mensah Daniel", "daniel mensah")).toBe(1);
    expect(similarity("José Álvarez", "Jose Alvarez")).toBe(1);
    expect(similarity("Daniel Mensah", "Completely Different")).toBeLessThan(0.5);
  });
});
