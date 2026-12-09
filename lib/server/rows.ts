import type { FlagDTO, Reason, Risk, Role, Status } from "@/lib/types";

export interface ProfileRow {
  id: string;
  role: Role;
  full_name: string;
  email: string;
  is_demo: boolean;
  onboarded: boolean;
  status: Status;
  trust_score: number | null;
  risk: Risk | null;
  reasons: Reason[];
  used_fallback: boolean;
  created_at: string;
}

export interface ConsultantRow {
  user_id: string;
  business_name: string;
  license_number: string;
  office_address: string;
  website: string;
}

export interface StudentRow {
  user_id: string;
  country: string;
  target_countries: string[];
  gpa: number | string;
  share_gpa: boolean;
  share_target_countries: boolean;
  share_contact: boolean;
  contact_email: string | null;
  contact_phone: string | null;
}

export interface DocumentRow {
  id: string;
  user_id: string;
  kind: "license" | "transcript";
  storage_path: string;
  mime: string;
  file_hash: string | null;
  extracted: unknown;
  created_at: string;
}

export interface FlagRow {
  id: string;
  user_id: string;
  message_id: string | null;
  risk: Risk;
  reason: string;
  kind: string;
  source: "rule" | "ai" | "verification";
  resolved: boolean;
  created_at: string;
}

export interface MessageRow {
  id: string;
  sender_id: string;
  recipient_id: string;
  body: string;
  created_at: string;
}

export interface HandshakeRow {
  id: string;
  code: string;
  student_id: string;
  consultant_id: string;
  created_at: string;
}

export function flagDto(r: FlagRow): FlagDTO {
  return {
    id: r.id,
    risk: r.risk,
    reason: r.reason,
    kind: r.kind,
    source: r.source,
    resolved: r.resolved,
    createdAt: r.created_at,
    messageId: r.message_id,
  };
}
