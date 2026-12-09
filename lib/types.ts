export type Role = "student" | "consultant";
export type Risk = "low" | "medium" | "high";
export type Status = "pending" | "verified" | "flagged";
export type CheckState = "pass" | "warn" | "fail";

export interface Reason {
  state: CheckState;
  text: string;
}

export interface FlagDTO {
  id: string;
  risk: Risk;
  reason: string;
  kind: string;
  source: "rule" | "ai" | "verification";
  resolved: boolean;
  createdAt: string;
  messageId: string | null;
}

export interface VerificationOutcome {
  score: number;
  risk: Risk;
  status: Status;
  reasons: Reason[];
  usedFallback: boolean;
}

export interface PublicCard {
  id: string;
  role: Role;
  name: string;
  status: Status;
  trustScore: number | null;
  risk: Risk | null;
  isSelf: boolean;
  consultant?: {
    businessName: string;
    website: string;
    officeAddress: string;
    licenseNumber: string;
  };
  student?: {
    gpa?: number;
    targetCountries?: string[];
    contactEmail?: string;
    contactPhone?: string;
  };
  /** Which optional student fields the viewer is allowed to see. */
  shared?: { gpa: boolean; targetCountries: boolean; contact: boolean };
}

export interface MessageDTO {
  id: string;
  senderId: string;
  recipientId: string;
  body: string;
  createdAt: string;
  flags: FlagDTO[];
}

export interface MeDTO {
  id: string;
  role: Role;
  fullName: string;
  email: string;
  onboarded: boolean;
  status: Status;
  trustScore: number | null;
  risk: Risk | null;
  reasons: Reason[];
  usedFallback: boolean;
  flags: FlagDTO[];
  consent?: { gpa: boolean; targetCountries: boolean; contact: boolean; contactUnlocked: boolean };
}
