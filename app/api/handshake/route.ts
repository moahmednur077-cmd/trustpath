import { z } from "zod";
import { ApiError, handle, parseJson } from "@/lib/server/api";
import { handshakeSchema } from "@/lib/schemas";
import { createHandshake, eligibilityFor } from "@/lib/server/handshake";
import { handshakeBetween } from "@/lib/server/people";

/** Can I shake hands with this person? Returns the exact reason when not. */
export const GET = handle(async ({ req, user }) => {
  const otherId = new URL(req.url).searchParams.get("with") ?? "";
  if (!z.string().uuid().safeParse(otherId).success) throw new ApiError(400, "Choose someone first.");
  const result = await eligibilityFor(user.id, otherId);
  const existing = await handshakeBetween(user.id, otherId);
  return result.ok ? { ok: true, code: existing?.code ?? null } : { ok: false, reason: result.reason };
});

export const POST = handle(async ({ req, user }) => {
  const { otherUserId } = await parseJson(req, handshakeSchema);
  const { code, created } = await createHandshake(user.id, otherUserId);
  return { code, created };
});
