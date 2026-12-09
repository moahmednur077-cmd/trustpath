import { admin, must } from "@/lib/server/db";
import { ApiError, handle, parseJson } from "@/lib/server/api";
import { consentSchema } from "@/lib/schemas";
import { requireProfile } from "@/lib/server/people";

export const PATCH = handle(async ({ req, user }) => {
  const profile = await requireProfile(user.id);
  if (profile.role !== "student") throw new ApiError(403, "Only students have privacy choices.");
  const input = await parseJson(req, consentSchema);
  const patch: Record<string, boolean> = {};
  if (input.shareGpa !== undefined) patch.share_gpa = input.shareGpa;
  if (input.shareTargetCountries !== undefined) patch.share_target_countries = input.shareTargetCountries;
  must(await admin().from("student_profiles").update(patch).eq("user_id", user.id));
  return { ok: true };
});
