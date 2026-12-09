import { NextResponse } from "next/server";
import { z } from "zod";
import { admin, must } from "@/lib/server/db";
import { ApiError, handle, parseJson } from "@/lib/server/api";
import { messageSchema } from "@/lib/schemas";
import { requireProfile } from "@/lib/server/people";
import { reviewMessage } from "@/lib/server/flags";
import { flagDto, type FlagRow, type MessageRow } from "@/lib/server/rows";
import type { MessageDTO } from "@/lib/types";

async function counterpart(userId: string, otherId: string) {
  const [me, other] = await Promise.all([requireProfile(userId), requireProfile(otherId)]);
  if (me.role === other.role || me.id === other.id) throw new ApiError(400, "Chats are between a student and a consultant.");
  return { me, other };
}

export const GET = handle(async ({ req, user }) => {
  const otherId = new URL(req.url).searchParams.get("with") ?? "";
  if (!z.string().uuid().safeParse(otherId).success) throw new ApiError(400, "Choose someone to chat with.");
  await counterpart(user.id, otherId);

  const db = admin();
  const rows = must(
    await db
      .from("messages")
      .select("*")
      .or(`and(sender_id.eq.${user.id},recipient_id.eq.${otherId}),and(sender_id.eq.${otherId},recipient_id.eq.${user.id})`)
      .order("created_at", { ascending: true })
      .limit(300),
  ) as MessageRow[];
  const ids = rows.map((m) => m.id);
  const flags = ids.length ? (must(await db.from("flags").select("*").in("message_id", ids)) as FlagRow[]) : [];
  const messages: MessageDTO[] = rows.map((m) => ({
    id: m.id,
    senderId: m.sender_id,
    recipientId: m.recipient_id,
    body: m.body,
    createdAt: m.created_at,
    flags: flags.filter((f) => f.message_id === m.id).map(flagDto),
  }));
  return NextResponse.json({ messages });
});

export const POST = handle(async ({ req, user }) => {
  const input = await parseJson(req, messageSchema);
  await counterpart(user.id, input.recipientId);
  const db = admin();

  const recent = must(
    await db
      .from("messages")
      .select("body")
      .or(`and(sender_id.eq.${user.id},recipient_id.eq.${input.recipientId}),and(sender_id.eq.${input.recipientId},recipient_id.eq.${user.id})`)
      .order("created_at", { ascending: false })
      .limit(4),
  ) as { body: string }[];

  const reviewed = await reviewMessage(input.body, recent.map((r) => r.body).reverse());
  const msg = must(
    await db.from("messages").insert({ sender_id: user.id, recipient_id: input.recipientId, body: input.body }).select("*").single(),
    "We couldn't send that message. Please try again.",
  ) as MessageRow;

  let flags: FlagRow[] = [];
  if (reviewed.length) {
    flags = must(
      await db
        .from("flags")
        .insert(reviewed.map((f) => ({ user_id: user.id, message_id: msg.id, risk: f.risk, reason: f.reason, kind: f.kind, source: f.source })))
        .select("*"),
    ) as FlagRow[];
  }
  const dto: MessageDTO = {
    id: msg.id,
    senderId: msg.sender_id,
    recipientId: msg.recipient_id,
    body: msg.body,
    createdAt: msg.created_at,
    flags: flags.map(flagDto),
  };
  return { message: dto };
});
