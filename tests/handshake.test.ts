import { describe, expect, it } from "vitest";
import { checkEligibility, type Party } from "@/lib/core/handshake";

const party = (over: Partial<Party>): Party => ({
  id: "x",
  role: "student",
  name: "Daniel Mensah",
  status: "verified",
  flags: [],
  ...over,
});

const student = party({ id: "s1", role: "student", name: "Daniel Mensah" });
const consultant = party({ id: "c1", role: "consultant", name: "Amara Okafor" });

describe("checkEligibility", () => {
  it("allows two verified people with no high-risk flags", () => {
    expect(checkEligibility(student, consultant)).toEqual({ ok: true });
    expect(checkEligibility(consultant, student)).toEqual({ ok: true });
  });

  it("ignores low and medium flags", () => {
    const c = party({ ...consultant, flags: [{ risk: "medium", resolved: false, reason: "Rushing" }, { risk: "low", resolved: false, reason: "x" }] });
    expect(checkEligibility(student, c)).toEqual({ ok: true });
  });

  it("allows a person whose high-risk flag has been resolved", () => {
    const c = party({ ...consultant, flags: [{ risk: "high", resolved: true, reason: "Pay now" }] });
    expect(checkEligibility(student, c)).toEqual({ ok: true });
  });

  it("blocks with the exact reason when the viewer is not verified", () => {
    const r = checkEligibility(party({ ...student, status: "pending" }), consultant);
    expect(r).toEqual({ ok: false, reason: "Finish your own verification first. Your profile isn't verified yet." });
  });

  it("blocks with the other side's name and top reason when they are not verified", () => {
    const fake = party({
      id: "c2",
      role: "consultant",
      name: "Victor Lane",
      status: "flagged",
      topReason: "We couldn't find this license number in the registry.",
    });
    const r = checkEligibility(student, fake);
    expect(r).toEqual({ ok: false, reason: "Victor Lane isn't verified. We couldn't find this license number in the registry." });
  });

  it("blocks when the other side is pending", () => {
    const r = checkEligibility(student, party({ ...consultant, status: "pending" }));
    expect(r).toEqual({ ok: false, reason: "Amara Okafor isn't verified." });
  });

  it("blocks on the other side's unresolved high-risk flag and names it", () => {
    const c = party({ ...consultant, flags: [{ risk: "high", resolved: false, reason: "Promising a guaranteed visa isn't something anyone can honestly do." }] });
    const r = checkEligibility(student, c);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.reason).toBe("Amara Okafor has an unresolved high-risk warning: Promising a guaranteed visa isn't something anyone can honestly do.");
  });

  it("blocks on the viewer's own unresolved high-risk flag", () => {
    const s = party({ ...student, flags: [{ risk: "high", resolved: false, reason: "Asking for a password" }] });
    const r = checkEligibility(s, consultant);
    expect(!r.ok && r.reason).toBe("You have an unresolved high-risk warning: Asking for a password");
  });

  it("rejects two people with the same role", () => {
    const r = checkEligibility(student, party({ id: "s2", role: "student", name: "Other" }));
    expect(r).toEqual({ ok: false, reason: "A handshake needs one student and one consultant." });
  });

  it("rejects a handshake with yourself", () => {
    expect(checkEligibility(student, student).ok).toBe(false);
  });
});
