import { z } from "zod";
import { admin, must } from "@/lib/server/db";
import { ApiError, handle } from "@/lib/server/api";
import type { FlagRow, MessageRow } from "@/lib/server/rows";

/** The person who received a flagged message can mark it as reviewed. */
export const POST = handle<{ id: string }>(async ({ user, params }) => {
  if (!z.string().uuid().safeParse(params.id).success) throw new ApiError(404, "We couldn't find that warning.");
  const db = admin();
  const flags = must(await db.from("flags").select("*").eq("id", params.id)) as FlagRow[];
  const flag = flags[0];
  if (!flag || !flag.message_id) throw new ApiError(404, "We couldn't find that warning.");
  const msgs = must(await db.from("messages").select("*").eq("id", flag.message_id)) as MessageRow[];
  if (!msgs[0] || msgs[0].recipient_id !== user.id) {
    throw new ApiError(403, "Only the person who received the message can mark it as reviewed.");
  }
  must(await db.from("flags").update({ resolved: true }).eq("id", flag.id));
  return { ok: true };
});
