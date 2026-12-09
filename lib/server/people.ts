import { admin, must } from "@/lib/server/db";
import type { ConsultantRow, HandshakeRow, ProfileRow, StudentRow } from "@/lib/server/rows";
import { buildPublicCard, type SubjectData } from "@/lib/core/consent";
import type { MeDTO, PublicCard, Role } from "@/lib/types";
import { ApiError } from "@/lib/server/api";
import { flagsForUser } from "@/lib/server/flags";

export async function getProfile(userId: string): Promise<ProfileRow | null> {
  const rows = must(await admin().from("profiles").select("*").eq("id", userId)) as ProfileRow[];
  return rows[0] ?? null;
}

export async function requireProfile(userId: string): Promise<ProfileRow> {
  const p = await getProfile(userId);
  if (!p) throw new ApiError(404, "We couldn't find that account.");
  return p;
}

export async function loadSubjects(profiles: ProfileRow[]): Promise<SubjectData[]> {
  if (profiles.length === 0) return [];
  const db = admin();
  const consultantIds = profiles.filter((p) => p.role === "consultant").map((p) => p.id);
  const studentIds = profiles.filter((p) => p.role === "student").map((p) => p.id);
  const consultants = consultantIds.length
    ? (must(await db.from("consultant_profiles").select("*").in("user_id", consultantIds)) as ConsultantRow[])
    : [];
  const students = studentIds.length
    ? (must(await db.from("student_profiles").select("*").in("user_id", studentIds)) as StudentRow[])
    : [];

  return profiles.map((p) => {
    const base: SubjectData = {
      id: p.id,
      role: p.role,
      fullName: p.full_name,
      status: p.status,
      trustScore: p.trust_score,
      risk: p.risk,
    };
    const c = consultants.find((x) => x.user_id === p.id);
    if (c) {
      base.consultant = { businessName: c.business_name, website: c.website, officeAddress: c.office_address, licenseNumber: c.license_number };
    }
    const s = students.find((x) => x.user_id === p.id);
    if (s) {
      base.student = {
        gpa: Number(s.gpa),
        targetCountries: s.target_countries ?? [],
        shareGpa: s.share_gpa,
        shareTargetCountries: s.share_target_countries,
        shareContact: s.share_contact,
        contactEmail: s.contact_email,
        contactPhone: s.contact_phone,
      };
    }
    return base;
  });
}

export async function handshakeBetween(a: string, b: string): Promise<HandshakeRow | null> {
  const rows = must(
    await admin()
      .from("handshakes")
      .select("*")
      .or(`and(student_id.eq.${a},consultant_id.eq.${b}),and(student_id.eq.${b},consultant_id.eq.${a})`)
      .limit(1),
  ) as HandshakeRow[];
  return rows[0] ?? null;
}

/** The single entry point for showing another person's data. Applies consent and handshake rules. */
export async function cardFor(viewerId: string, subjectId: string): Promise<PublicCard> {
  const profile = await requireProfile(subjectId);
  const [subject] = await loadSubjects([profile]);
  const hs = viewerId === subjectId ? null : await handshakeBetween(viewerId, subjectId);
  return buildPublicCard(viewerId, subject, Boolean(hs));
}

export async function directoryFor(viewer: ProfileRow): Promise<PublicCard[]> {
  const otherRole: Role = viewer.role === "student" ? "consultant" : "student";
  const profiles = must(
    await admin().from("profiles").select("*").eq("role", otherRole).eq("onboarded", true).order("trust_score", { ascending: false }),
  ) as ProfileRow[];
  const subjects = await loadSubjects(profiles);
  const col = viewer.role === "student" ? "student_id" : "consultant_id";
  const other = viewer.role === "student" ? "consultant_id" : "student_id";
  const hs = must(await admin().from("handshakes").select("*").eq(col, viewer.id)) as HandshakeRow[];
  const shaken = new Set(hs.map((h) => (h as unknown as Record<string, string>)[other]));
  return subjects.map((s) => buildPublicCard(viewer.id, s, shaken.has(s.id)));
}

export async function loadMe(userId: string): Promise<MeDTO> {
  const p = await requireProfile(userId);
  const flags = await flagsForUser(userId);
  const me: MeDTO = {
    id: p.id,
    role: p.role,
    fullName: p.full_name,
    email: p.email,
    onboarded: p.onboarded,
    status: p.status,
    trustScore: p.trust_score,
    risk: p.risk,
    reasons: p.reasons ?? [],
    usedFallback: p.used_fallback,
    flags,
  };
  if (p.role === "student") {
    const rows = must(await admin().from("student_profiles").select("*").eq("user_id", userId)) as StudentRow[];
    const s = rows[0];
    const hs = must(await admin().from("handshakes").select("id").eq("student_id", userId).limit(1)) as { id: string }[];
    if (s) {
      me.consent = {
        gpa: s.share_gpa,
        targetCountries: s.share_target_countries,
        contact: hs.length > 0,
        contactUnlocked: hs.length > 0,
      };
    }
  }
  return me;
}
