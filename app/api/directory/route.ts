import { handle } from "@/lib/server/api";
import { directoryFor, requireProfile } from "@/lib/server/people";

export const GET = handle(async ({ user }) => {
  const viewer = await requireProfile(user.id);
  return { people: await directoryFor(viewer) };
});
