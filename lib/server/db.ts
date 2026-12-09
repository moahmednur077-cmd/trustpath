import { admin } from "@/lib/supabase/admin";
import { ApiError } from "@/lib/server/api";

/** Run a Supabase query and throw a friendly error if it failed. */
export function must<T>(res: { data: T | null; error: { message: string } | null }, friendly = "We couldn't load that right now. Please try again."): T {
  if (res.error) {
    console.error("[db]", res.error.message);
    throw new ApiError(500, friendly);
  }
  return res.data as T;
}

export { admin };
