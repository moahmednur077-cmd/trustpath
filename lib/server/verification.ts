import { admin, must } from "@/lib/server/db";
import type { ConsultantRow, DocumentRow, ProfileRow, StudentRow } from "@/lib/server/rows";
import {
  consultantChecks,
  studentChecks,
  summarize,
  type CheckSummary,
  type LicenseExtraction,
  type RegistryRow,
  type TranscriptExtraction,
} from "@/lib/core/scoring";
import { normalizeId, similarity } from "@/lib/core/text";
import { licenseExtractionSchema, transcriptExtractionSchema } from "@/lib/schemas";
import { callVisionJson, isAiEnabled, type Schema } from "@/lib/server/llm";
import { downloadDocument } from "@/lib/server/storage";
import { ApiError } from "@/lib/server/api";

const LICENSE_PROMPT =
  "You are reading a photo or scan of a business license for an education consultancy. Extract the fields below exactly as printed. " +
  "Also look carefully for signs the document was edited (mismatched fonts, uneven spacing, pasted or blurred areas, inconsistent dates, odd edges) " +
  "and list each sign as a short phrase in tamper_signals. Use an empty list if you see none. " +
  'Reply with strict JSON only: {"business_name": string, "license_number": string, "holder_name": string|null, "expiry_date": "YYYY-MM-DD"|null, "issuing_body": string|null, "tamper_signals": string[]}.';

const TRANSCRIPT_PROMPT =
  "You are reading a photo or scan of a student academic transcript. Extract the student's full name and the overall GPA on a 4.0 scale " +
  "(convert only if the document clearly states the scale). Also look carefully for signs the document was edited " +
  "(mismatched fonts, altered grade values, pasted or blurred areas, uneven alignment) and list each as a short phrase in tamper_signals. " +
  'Reply with strict JSON only: {"student_name": string, "gpa": number, "institution": string|null, "tamper_signals": string[]}.';

async function latestDocument(userId: string, kind: "license" | "transcript"): Promise<DocumentRow | null> {
  const rows = must(
    await admin().from("documents").select("*").eq("user_id", userId).eq("kind", kind).order("created_at", { ascending: false }).limit(1),
  ) as DocumentRow[];
  return rows[0] ?? null;
}

/** Stored reading first, then the AI. Returns null when the document can't be read automatically. */
async function readDocument<T>(doc: DocumentRow | null, schema: Schema<T>, prompt: string): Promise<T | null> {
  if (!doc) return null;
  if (doc.extracted) {
    const stored = schema.safeParse(doc.extracted);
    if (stored.success) return stored.data;
  }
  if (!isAiEnabled()) return null;
  try {
    const bytes = await downloadDocument(doc.storage_path);
    if (!bytes) return null;
    const result = await callVisionJson({ prompt, image: { mime: doc.mime, data: bytes }, schema });
    await admin().from("documents").update({ extracted: result }).eq("id", doc.id);
    return result;
  } catch {
    return null;
  }
}

async function findRegistry(licenseNumber: string): Promise<RegistryRow | null> {
  const rows = must(await admin().from("mock_registry").select("*")) as RegistryRow[];
  const wanted = normalizeId(licenseNumber);
  return rows.find((r) => normalizeId(r.license_number) === wanted) ?? null;
}

async function hasDuplicate(userId: string, fullName: string, gpa: number, hash: string | null): Promise<boolean> {
  const others = must(await admin().from("student_profiles").select("user_id, gpa").neq("user_id", userId)) as Pick<StudentRow, "user_id" | "gpa">[];
  if (others.length) {
    const ids = others.map((o) => o.user_id);
    const names = must(await admin().from("profiles").select("id, full_name").in("id", ids)) as Pick<ProfileRow, "id" | "full_name">[];
    for (const o of others) {
      const name = names.find((n) => n.id === o.user_id)?.full_name ?? "";
      if (similarity(name, fullName) >= 0.95 && Math.abs(Number(o.gpa) - gpa) < 0.01) return true;
    }
  }
  if (hash) {
    const same = must(
      await admin().from("documents").select("id").eq("kind", "transcript").eq("file_hash", hash).neq("user_id", userId).limit(1),
    ) as { id: string }[];
    if (same.length) return true;
  }
  return false;
}

async function persist(userId: string, summary: CheckSummary) {
  const db = admin();
  must(
    await db
      .from("profiles")
      .update({
        status: summary.status,
        trust_score: summary.score,
        risk: summary.risk,
        reasons: summary.reasons,
        used_fallback: summary.usedFallback,
        onboarded: true,
      })
      .eq("id", userId),
  );
  must(await db.from("flags").delete().eq("user_id", userId).eq("source", "verification"));
  if (summary.flags.length) {
    must(
      await db.from("flags").insert(
        summary.flags.map((f) => ({ user_id: userId, risk: f.risk, reason: f.reason, kind: f.kind, source: "verification" })),
      ),
    );
  }
}

export async function verifyConsultant(userId: string, today?: Date): Promise<CheckSummary> {
  const db = admin();
  const rows = must(await db.from("consultant_profiles").select("*").eq("user_id", userId)) as ConsultantRow[];
  const c = rows[0];
  if (!c) throw new ApiError(400, "Please add your business details first.");
  const doc = await latestDocument(userId, "license");
  const extraction = await readDocument<LicenseExtraction>(doc, licenseExtractionSchema, LICENSE_PROMPT);
  const registry = await findRegistry(c.license_number);
  const summary = summarize(
    consultantChecks({ form: { businessName: c.business_name, licenseNumber: c.license_number }, extraction, registry, today }),
  );
  await persist(userId, summary);
  return summary;
}

export async function verifyStudent(userId: string): Promise<CheckSummary> {
  const db = admin();
  const profiles = must(await db.from("profiles").select("full_name").eq("id", userId)) as Pick<ProfileRow, "full_name">[];
  const students = must(await db.from("student_profiles").select("*").eq("user_id", userId)) as StudentRow[];
  const s = students[0];
  if (!s || !profiles[0]) throw new ApiError(400, "Please add your details first.");
  const doc = await latestDocument(userId, "transcript");
  const extraction = await readDocument<TranscriptExtraction>(doc, transcriptExtractionSchema, TRANSCRIPT_PROMPT);
  const gpa = Number(s.gpa);
  const dup = await hasDuplicate(userId, profiles[0].full_name, gpa, doc?.file_hash ?? null);
  const summary = summarize(studentChecks({ form: { fullName: profiles[0].full_name, gpa }, extraction, hasDuplicate: dup }));
  await persist(userId, summary);
  return summary;
}
