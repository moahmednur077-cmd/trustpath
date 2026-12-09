import type { PublicCard, Risk, Role, Status } from "@/lib/types";

export interface SubjectData {
  id: string;
  role: Role;
  fullName: string;
  status: Status;
  trustScore: number | null;
  risk: Risk | null;
  consultant?: { businessName: string; website: string; officeAddress: string; licenseNumber: string };
  student?: {
    gpa: number;
    targetCountries: string[];
    shareGpa: boolean;
    shareTargetCountries: boolean;
    shareContact: boolean;
    contactEmail: string | null;
    contactPhone: string | null;
  };
}

/**
 * The only function that turns another user's data into something the UI may show.
 * - Consultants are shown in full (business details are public by design).
 * - A student's GPA and target countries are shown only if the student allowed them.
 * - A student's contact details are shown only after a handshake exists.
 */
export function buildPublicCard(viewerId: string, subject: SubjectData, hasHandshake: boolean): PublicCard {
  const isSelf = viewerId === subject.id;
  const card: PublicCard = {
    id: subject.id,
    role: subject.role,
    name: subject.fullName,
    status: subject.status,
    trustScore: subject.trustScore,
    risk: subject.risk,
    isSelf,
  };

  if (subject.role === "consultant" && subject.consultant) {
    card.consultant = { ...subject.consultant };
    return card;
  }

  if (subject.role === "student" && subject.student) {
    const s = subject.student;
    const showGpa = isSelf || s.shareGpa;
    const showTargets = isSelf || s.shareTargetCountries;
    const showContact = isSelf || hasHandshake;
    card.shared = { gpa: showGpa, targetCountries: showTargets, contact: showContact };
    card.student = {};
    if (showGpa) card.student.gpa = s.gpa;
    if (showTargets) card.student.targetCountries = [...s.targetCountries];
    if (showContact) {
      if (s.contactEmail) card.student.contactEmail = s.contactEmail;
      if (s.contactPhone) card.student.contactPhone = s.contactPhone;
    }
  }
  return card;
}
