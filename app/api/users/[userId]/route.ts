import { z } from "zod";
import { ApiError, handle } from "@/lib/server/api";
import { cardFor } from "@/lib/server/people";

export const GET = handle<{ userId: string }>(async ({ user, params }) => {
  if (!z.string().uuid().safeParse(params.userId).success) throw new ApiError(404, "We couldn't find that person.");
  return { card: await cardFor(user.id, params.userId) };
});
