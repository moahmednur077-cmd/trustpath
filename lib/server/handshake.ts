import { nanoid } from "nanoid";
import { admin, must } from "@/lib/server/db";
import type { FlagRow, HandshakeRow, ProfileRow } from "@/lib/server/rows";
import { checkEligibility, type Eligibility, type Party } from "@/lib/core/handshake";
import { ApiError } from "@/lib/server/api";
import { handshakeBetween, requireProfile } from "@/lib/server/people";

async function loadParty(profile: ProfileRow): Promise<Party> {
  const flags = must(await admin().from("flags").select("*").eq("user_id", profile.id)) as FlagRow[];
  const firstFail = (profile.reasons ?? []).find((r) => r.state === "fail");
  return {
    id: profile.id,
    role: profile.role,
    name: profile.full_name,
    status: profile.status,
    topReason: firstFail?.text ?? null,
    flags: flags.map((f) => ({ risk: f.risk, resolved: f.resolved, reason: f.reason })),
  };
}

export async function eligibilityFor(viewerId: string, otherId: string): Promise<Eligibility> {
  const [viewer, other] = await Promise.all([requireProfile(viewerId), requireProfile(otherId)]);
  const [a, b] = await Promise.all([loadParty(viewer), loadParty(other)]);
  // A handshake that already exists is always fine to open again.
  if (viewer.id !== other.id && viewer.role !== other.role && (await handshakeBetween(viewerId, otherId))) {
    return { ok: true };
  }
  return checkEligibility(a, b);
}

export async function createHandshake(viewerId: string, otherId: string): Promise<{ code: string; created: boolean }> {
  const existing = await handshakeBetween(viewerId, otherId);
  if (existing) return { code: existing.code, created: false };

  const result = await eligibilityFor(viewerId, otherId);
  if (!result.ok) throw new ApiError(422, result.reason);

  const viewer = await requireProfile(viewerId);
  const studentId = viewer.role === "student" ? viewerId : otherId;
  const consultantId = viewer.role === "consultant" ? viewerId : otherId;

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = nanoid(10).replace(/[_-]/g, "x");
    const { data, error } = await admin()
      .from("handshakes")
      .insert({ code, student_id: studentId, consultant_id: consultantId })
      .select("code")
      .single();
    if (!error && data) return { code: (data as { code: string }).code, created: true };
    // Unique violation on the pair means someone created it at the same time.
    const again = await handshakeBetween(viewerId, otherId);
    if (again) return { code: again.code, created: false };
  }
  throw new ApiError(500, "We couldn't create the handshake. Please try again.");
}

export interface ProofData {
  code: string;
  createdAt: string;
  student: { id: string; name: string };
  consultant: { id: string; name: string; businessName: string | null };
}

async function proofFrom(h: HandshakeRow): Promise<ProofData> {
  const profiles = must(await admin().from("profiles").select("id, full_name").in("id", [h.student_id, h.consultant_id])) as Pick<ProfileRow, "id" | "full_name">[];
  const biz = must(await admin().from("consultant_profiles").select("business_name").eq("user_id", h.consultant_id)) as { business_name: string }[];
  return {
    code: h.code,
    createdAt: h.created_at,
    student: { id: h.student_id, name: profiles.find((p) => p.id === h.student_id)?.full_name ?? "Student" },
    consultant: { id: h.consultant_id, name: profiles.find((p) => p.id === h.consultant_id)?.full_name ?? "Consultant", businessName: biz[0]?.business_name ?? null },
  };
}

async function byCode(code: string): Promise<HandshakeRow | null> {
  if (!/^[A-Za-z0-9]{6,20}$/.test(code)) return null;
  const rows = must(await admin().from("handshakes").select("*").eq("code", code).limit(1)) as HandshakeRow[];
  return rows[0] ?? null;
}

/** Public proof: names and date only. Nothing private. */
export async function getPublicProof(code: string): Promise<ProofData | null> {
  const h = await byCode(code);
  return h ? proofFrom(h) : null;
}

/** Participant view. Returns null for unknown codes and throws 403 for outsiders. */
export async function getParticipantView(code: string, userId: string) {
  const h = await byCode(code);
  if (!h) return null;
  if (h.student_id !== userId && h.consultant_id !== userId) {
    throw new ApiError(403, "Only the two people in this handshake can open this page.");
  }
  return { proof: await proofFrom(h), otherUserId: h.student_id === userId ? h.consultant_id : h.student_id };
}
