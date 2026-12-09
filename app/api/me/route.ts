import { handle } from "@/lib/server/api";
import { loadMe } from "@/lib/server/people";

export const GET = handle(async ({ user }) => loadMe(user.id));
