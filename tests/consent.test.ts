import { describe, expect, it } from "vitest";
import { buildPublicCard, type SubjectData } from "@/lib/core/consent";

const student = (over: Partial<NonNullable<SubjectData["student"]>> = {}): SubjectData => ({
  id: "s1",
  role: "student",
  fullName: "Daniel Mensah",
  status: "verified",
  trustScore: 100,
  risk: "low",
  student: {
    gpa: 3.7,
    targetCountries: ["Germany", "Canada"],
    shareGpa: false,
    shareTargetCountries: false,
    shareContact: false,
    contactEmail: "daniel@example.com",
    contactPhone: "+233 24 555 0142",
    ...over,
  },
});

const consultant: SubjectData = {
  id: "c1",
  role: "consultant",
  fullName: "Amara Okafor",
  status: "verified",
  trustScore: 100,
  risk: "low",
  consultant: { businessName: "Northbridge", website: "https://n.example.com", officeAddress: "14 Harbour Street", licenseNumber: "LIC-48213" },
};

describe("buildPublicCard (consent filter)", () => {
  it("shows a consultant only the base card when the student shared nothing", () => {
    const card = buildPublicCard("c1", student(), false);
    expect(card.name).toBe("Daniel Mensah");
    expect(card.trustScore).toBe(100);
    expect(card.student).toEqual({});
    expect(card.shared).toEqual({ gpa: false, targetCountries: false, contact: false });
  });

  it("omits fields entirely instead of returning null or empty values", () => {
    const json = JSON.stringify(buildPublicCard("c1", student(), false));
    expect(json).not.toContain("3.7");
    expect(json).not.toContain("Germany");
    expect(json).not.toContain("daniel@example.com");
    expect(json).not.toContain("555");
  });

  it("shows the GPA only when allowed", () => {
    const card = buildPublicCard("c1", student({ shareGpa: true }), false);
    expect(card.student?.gpa).toBe(3.7);
    expect(card.student?.targetCountries).toBeUndefined();
  });

  it("shows target countries only when allowed", () => {
    const card = buildPublicCard("c1", student({ shareTargetCountries: true }), false);
    expect(card.student?.targetCountries).toEqual(["Germany", "Canada"]);
    expect(card.student?.gpa).toBeUndefined();
  });

  it("keeps contact details locked without a handshake, even if the toggle is on", () => {
    const card = buildPublicCard("c1", student({ shareContact: true, shareGpa: true }), false);
    expect(card.student?.contactEmail).toBeUndefined();
    expect(card.student?.contactPhone).toBeUndefined();
    expect(card.shared?.contact).toBe(false);
  });

  it("unlocks contact details after a handshake", () => {
    const card = buildPublicCard("c1", student(), true);
    expect(card.student?.contactEmail).toBe("daniel@example.com");
    expect(card.student?.contactPhone).toBe("+233 24 555 0142");
    expect(card.shared?.contact).toBe(true);
    // a handshake does not reveal fields the student kept private
    expect(card.student?.gpa).toBeUndefined();
  });

  it("shows students everything about themselves", () => {
    const card = buildPublicCard("s1", student(), false);
    expect(card.isSelf).toBe(true);
    expect(card.student?.gpa).toBe(3.7);
    expect(card.student?.targetCountries).toEqual(["Germany", "Canada"]);
    expect(card.student?.contactEmail).toBe("daniel@example.com");
  });

  it("shows consultant business details to everyone", () => {
    const card = buildPublicCard("s1", consultant, false);
    expect(card.consultant?.businessName).toBe("Northbridge");
    expect(card.consultant?.licenseNumber).toBe("LIC-48213");
    expect(card.student).toBeUndefined();
  });

  it("does not mutate the source data", () => {
    const subject = student({ shareTargetCountries: true });
    const card = buildPublicCard("c1", subject, false);
    card.student!.targetCountries!.push("Mars");
    expect(subject.student!.targetCountries).toEqual(["Germany", "Canada"]);
  });
});
