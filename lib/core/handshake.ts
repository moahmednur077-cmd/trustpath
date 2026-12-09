import type { Risk, Role, Status } from "@/lib/types";

export interface Party {
  id: string;
  role: Role;
  name: string;
  status: Status;
  /** First failing verification reason, shown when the party is not verified. */
  topReason?: string | null;
  flags: { risk: Risk; resolved: boolean; reason: string }[];
}

export type Eligibility = { ok: true } | { ok: false; reason: string };

/**
 * A handshake is allowed only when both sides are verified and neither side
 * has an unresolved high-risk flag. Returns the first exact reason when blocked.
 */
export function checkEligibility(viewer: Party, other: Party): Eligibility {
  if (viewer.id === other.id) return { ok: false, reason: "You can't shake hands with yourself." };
  if (viewer.role === other.role) {
    return { ok: false, reason: "A handshake needs one student and one consultant." };
  }
  if (viewer.status !== "verified") {
    return { ok: false, reason: "Finish your own verification first. Your profile isn't verified yet." };
  }
  if (other.status !== "verified") {
    const why = other.topReason ? ` ${other.topReason}` : "";
    return { ok: false, reason: `${other.name} isn't verified.${why}` };
  }
  for (const party of [viewer, other]) {
    const high = party.flags.find((f) => f.risk === "high" && !f.resolved);
    if (high) {
      const who = party.id === viewer.id ? "You have" : `${party.name} has`;
      return { ok: false, reason: `${who} an unresolved high-risk warning: ${high.reason}` };
    }
  }
  return { ok: true };
}
