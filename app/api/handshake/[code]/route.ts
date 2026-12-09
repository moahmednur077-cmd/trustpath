import { ApiError, handle } from "@/lib/server/api";
import { getParticipantView } from "@/lib/server/handshake";
import { cardFor } from "@/lib/server/people";

export const GET = handle<{ code: string }>(async ({ user, params }) => {
  const view = await getParticipantView(params.code, user.id);
  if (!view) throw new ApiError(404, "We couldn't find that handshake.");
  const [self, other] = await Promise.all([cardFor(user.id, user.id), cardFor(user.id, view.otherUserId)]);
  return { proof: view.proof, self, other };
});
