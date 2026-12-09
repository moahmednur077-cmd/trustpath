import type { Risk, Status } from "@/lib/types";

export type Tone = "ok" | "warn" | "danger" | "info" | "neutral";

export const riskTone: Record<Risk, Tone> = { low: "ok", medium: "warn", high: "danger" };
export const riskLabel: Record<Risk, string> = { low: "Low risk", medium: "Medium risk", high: "High risk" };
export const riskColor: Record<Risk, string> = { low: "#16A34A", medium: "#F59E0B", high: "#DC2626" };

export function statusTone(status: Status, risk?: Risk | null): Tone {
  if (status === "verified") return "ok";
  if (status === "flagged") return risk === "medium" ? "warn" : "danger";
  return "neutral";
}

export const statusLabel: Record<Status, string> = { pending: "Pending", verified: "Verified", flagged: "Flagged" };
