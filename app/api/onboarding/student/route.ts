import { admin, must } from "@/lib/server/db";
import { ApiError, handle } from "@/lib/server/api";
import { studentConsentInitial, studentDetailsSchema } from "@/lib/schemas";
import { requireProfile } from "@/lib/server/people";
import { uploadDocument, validateUpload } from "@/lib/server/storage";
import { verifyStudent } from "@/lib/server/verification";

export const maxDuration = 60;

export const POST = handle(async ({ req, user }) => {
  const profile = await requireProfile(user.id);
  if (profile.role !== "student") throw new ApiError(403, "This step is for students.");

  const form = await req.formData();
  let targets: unknown = [];
  try {
    targets = JSON.parse(String(form.get("targetCountries") ?? "[]"));
  } catch {
    throw new ApiError(400, "Please pick your target countries again.");
  }
  const details = studentDetailsSchema.parse({
    fullName: form.get("fullName"),
    country: form.get("country"),
    targetCountries: targets,
    gpa: form.get("gpa"),
  });
  const consent = studentConsentInitial.parse({
    shareGpa: form.get("shareGpa") === "true",
    shareTargetCountries: form.get("shareTargetCountries") === "true",
  });
  const file = validateUpload(form.get("file") as File | null);
  const bytes = new Uint8Array(await file.arrayBuffer());

  const db = admin();
  must(await db.from("profiles").update({ full_name: details.fullName }).eq("id", user.id));
  must(
    await db.from("student_profiles").upsert(
      {
        user_id: user.id,
        country: details.country,
        target_countries: details.targetCountries,
        gpa: details.gpa,
        share_gpa: consent.shareGpa,
        share_target_countries: consent.shareTargetCountries,
        share_contact: false,
        contact_email: profile.email,
      },
      { onConflict: "user_id" },
    ),
  );
  const { path, hash } = await uploadDocument(user.id, "transcript", bytes, file.type);
  must(await db.from("documents").insert({ user_id: user.id, kind: "transcript", storage_path: path, mime: file.type, file_hash: hash }));

  const result = await verifyStudent(user.id);
  return { score: result.score, risk: result.risk, status: result.status, reasons: result.reasons, usedFallback: result.usedFallback };
});
