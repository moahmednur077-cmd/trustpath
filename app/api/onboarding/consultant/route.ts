import { admin, must } from "@/lib/server/db";
import { ApiError, handle } from "@/lib/server/api";
import { consultantDetailsSchema } from "@/lib/schemas";
import { requireProfile } from "@/lib/server/people";
import { uploadDocument, validateUpload } from "@/lib/server/storage";
import { verifyConsultant } from "@/lib/server/verification";

export const maxDuration = 60;

function withProtocol(url: string) {
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

export const POST = handle(async ({ req, user }) => {
  const profile = await requireProfile(user.id);
  if (profile.role !== "consultant") throw new ApiError(403, "This step is for consultants.");

  const form = await req.formData();
  const details = consultantDetailsSchema.parse({
    businessName: form.get("businessName"),
    licenseNumber: form.get("licenseNumber"),
    officeAddress: form.get("officeAddress"),
    website: form.get("website"),
  });
  const file = validateUpload(form.get("file") as File | null);
  const bytes = new Uint8Array(await file.arrayBuffer());

  const db = admin();
  must(
    await db.from("consultant_profiles").upsert(
      {
        user_id: user.id,
        business_name: details.businessName,
        license_number: details.licenseNumber,
        office_address: details.officeAddress,
        website: withProtocol(details.website),
      },
      { onConflict: "user_id" },
    ),
  );
  const { path, hash } = await uploadDocument(user.id, "license", bytes, file.type);
  must(await db.from("documents").insert({ user_id: user.id, kind: "license", storage_path: path, mime: file.type, file_hash: hash }));

  const result = await verifyConsultant(user.id);
  return { score: result.score, risk: result.risk, status: result.status, reasons: result.reasons, usedFallback: result.usedFallback };
});
