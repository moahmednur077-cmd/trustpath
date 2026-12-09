import { describe, expect, it } from "vitest";
import { scanMessage } from "@/lib/core/flagRules";
import { DEMO_MESSAGES } from "@/lib/core/demo-data";

const kinds = (t: string) => scanMessage(t).map((f) => f.kind);

describe("rule-based flag engine", () => {
  it("catches guarantee claims", () => {
    expect(kinds("We offer a 100% visa guarantee")).toContain("guarantee_claim");
    expect(kinds("Your scholarship is guaranteed")).toContain("guarantee_claim");
    expect(kinds("Sure approval for every applicant")).toContain("guarantee_claim");
  });

  it("catches pay-now pressure", () => {
    expect(kinds("Pay now to keep your place")).toContain("payment_pressure");
    expect(kinds("Please transfer the fee today")).toContain("payment_pressure");
    expect(kinds("Pay a deposit to secure your slot")).toContain("payment_pressure");
  });

  it("catches artificial urgency as medium risk", () => {
    const f = scanMessage("Last chance! Only 3 slots left");
    expect(f.map((x) => x.kind)).toContain("artificial_urgency");
    expect(f.find((x) => x.kind === "artificial_urgency")?.risk).toBe("medium");
  });

  it("catches requests for passwords and one-time codes as high risk", () => {
    for (const text of ["Send me your password", "What is the OTP you received?", "Share your login details"]) {
      const f = scanMessage(text);
      expect(f.find((x) => x.kind === "credential_request")?.risk).toBe("high");
    }
  });

  it("does not flag a warning not to share a password", () => {
    expect(kinds("Never share your password with anyone")).not.toContain("credential_request");
  });

  it("leaves ordinary professional messages alone", () => {
    expect(scanMessage("Hi Daniel, let's go through your deadlines and documents on Monday.")).toEqual([]);
    expect(scanMessage("Could you tell me about the scholarship timeline?")).toEqual([]);
  });

  it("gives every flag a risk level and a plain reason", () => {
    for (const f of scanMessage("100% guarantee, pay now, last chance, send your password")) {
      expect(["low", "medium", "high"]).toContain(f.risk);
      expect(f.reason.length).toBeGreaterThan(20);
      expect(f.reason).not.toMatch(/scam/i); // warnings, never verdicts
    }
  });

  it("returns each kind at most once per message", () => {
    const k = kinds("100% guarantee! We guarantee your visa");
    expect(k.filter((x) => x === "guarantee_claim")).toHaveLength(1);
  });

  it("flags the seeded demo chats as documented in schema.sql", () => {
    const byIndex = DEMO_MESSAGES.map((m) => kinds(m.body).sort());
    expect(byIndex[0]).toEqual([]);
    expect(byIndex[1]).toEqual([]);
    expect(byIndex[2]).toEqual(["artificial_urgency", "guarantee_claim", "payment_pressure"]);
    expect(byIndex[3]).toEqual([]);
    expect(byIndex[4]).toEqual(["credential_request"]);
  });
});
