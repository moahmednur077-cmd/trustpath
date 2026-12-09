import { admin } from "@/lib/server/db";
import { ApiError, handle, parseJson } from "@/lib/server/api";
import { signupSchema } from "@/lib/schemas";

export const POST = handle(
  async ({ req }) => {
    const input = await parseJson(req, signupSchema);
    const db = admin();
    const { data, error } = await db.auth.admin.createUser({
      email: input.email,
      password: input.password,
      email_confirm: true,
      user_metadata: { full_name: input.fullName, role: input.role },
    });
    if (error || !data.user) {
      if (error && /already|registered|exists/i.test(error.message)) {
        throw new ApiError(409, "An account with this email already exists. Try signing in instead.");
      }
      throw new ApiError(400, "We couldn't create your account. Please check your details and try again.");
    }
    const { error: profileError } = await db.from("profiles").insert({
      id: data.user.id,
      role: input.role,
      full_name: input.fullName,
      email: input.email,
    });
    if (profileError) {
      await db.auth.admin.deleteUser(data.user.id);
      throw new ApiError(500, "We couldn't finish setting up your account. Please try again.");
    }
    return { ok: true, role: input.role };
  },
  { auth: false },
);
