import { admin, must } from "@/lib/server/db";
import { flagDto, type FlagRow } from "@/lib/server/rows";
import { scanMessage, type RuleFlag } from "@/lib/core/flagRules";
import { callTextJson, isAiEnabled } from "@/lib/server/llm";
import { llmFlagsSchema } from "@/lib/schemas";
import type { FlagDTO, Risk } from "@/lib/types";

export async function flagsForUser(userId: string): Promise<FlagDTO[]> {
  const rows = must(
    await admin().from("flags").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
  ) as FlagRow[];
  return rows.map(flagDto);
}

export interface ReviewedFlag {
  kind: string;
  risk: Risk;
  reason: string;
  source: "rule" | "ai";
}

/**
 * Rule checks run first. The LLM then looks for anything subtle, but only when
 * AI is available. Any LLM failure silently falls back to the rule result.
 */
export async function reviewMessage(body: string, history: string[] = []): Promise<ReviewedFlag[]> {
  const ruleFlags: RuleFlag[] = scanMessage(body);
  const flags: ReviewedFlag[] = ruleFlags.map((f) => ({ ...f, source: "rule" as const }));

  const alreadyHigh = ruleFlags.some((f) => f.risk === "high");
  if (!alreadyHigh && isAiEnabled()) {
    try {
      const context = history.length ? `Earlier messages:\n${history.slice(-4).map((h) => `- ${h}`).join("\n")}\n\n` : "";
      const result = await callTextJson({
        timeoutMs: 6000,
        schema: llmFlagsSchema,
        prompt:
          "You review chat messages between a student applying for a foreign scholarship and an education consultant. " +
          "Find subtle scam or safety warning signs that simple keyword rules might miss, for example: asking to move to another app or pay off-platform, " +
          "asking for personal documents or bank details, pretending to be an official, or claims that are too good to be true. " +
          "Do not flag normal, polite, professional messages. Reply with strict JSON only: " +
          '{"flags":[{"risk":"medium|high","kind":"short_snake_case","reason":"one plain sentence a student can understand"}]}. ' +
          'Use {"flags":[]} when the message looks fine. Never state that someone is definitely a scammer.\n\n' +
          context +
          `Message to review:\n"""${body}"""`,
      });
      const known = new Set(flags.map((f) => f.kind));
      for (const f of result.flags.slice(0, 2)) {
        if (f.risk === "low" || known.has(f.kind)) continue;
        flags.push({ kind: f.kind.slice(0, 40), risk: f.risk, reason: f.reason.slice(0, 220), source: "ai" });
      }
    } catch {
      // Rule-based result stands. The message is still sent.
    }
  }
  return flags;
}
