import type { Risk } from "@/lib/types";

export interface RuleFlag {
  kind: "guarantee_claim" | "payment_pressure" | "artificial_urgency" | "credential_request";
  risk: Risk;
  reason: string;
}

interface Rule extends RuleFlag {
  patterns: RegExp[];
}

const RULES: Rule[] = [
  {
    kind: "guarantee_claim",
    risk: "high",
    reason: "Promising a guaranteed visa, scholarship or admission isn't something anyone can honestly do.",
    patterns: [
      /\b(100\s?%|hundred percent)\s*(visa\s*|scholarship\s*|admission\s*)?(guarantee|guaranteed|sure|certain|success)/i,
      /\bguarantee[ds]?\b[^.!?]{0,40}\b(visa|scholarship|admission|approval|acceptance)\b/i,
      /\b(visa|scholarship|admission|approval|acceptance)\b[^.!?]{0,40}\bguarantee[ds]?\b/i,
      /\bsure (approval|visa|admission|acceptance)\b/i,
      /\bno risk\b/i,
    ],
  },
  {
    kind: "payment_pressure",
    risk: "high",
    reason: "Pushing you to pay right away is a common pressure tactic. Take your time and check first.",
    patterns: [
      /\bpay\s*(now|today|immediately|first|asap)\b/i,
      /\b(send|transfer|wire)\b[^.!?]{0,25}\b(money|payment|fees?|deposit)\b[^.!?]{0,25}\b(now|today|immediately|asap)\b/i,
      /\bpay\b[^.!?]{0,30}\bto (secure|reserve|hold|lock)\b/i,
    ],
  },
  {
    kind: "artificial_urgency",
    risk: "medium",
    reason: "This message creates a rush. Real opportunities rarely disappear within hours.",
    patterns: [
      /\b(last chance|only today|act now|hurry|final (call|warning))\b/i,
      /\boffer (ends|expires)\b/i,
      /\bexpires? (tonight|today|soon|in \d+ (hours?|minutes?))\b/i,
      /\blimited (slots|seats|spots|places)\b/i,
      /\bonly \d+ (slots|seats|spots|places) left\b/i,
    ],
  },
  {
    kind: "credential_request",
    risk: "high",
    reason: "Nobody on TrustPath should ask for your password, PIN or one-time code.",
    patterns: [
      /\b(password|passcode|otp|one[- ]time (code|password|pin)|verification code|login details|cvv)\b/i,
      /\bpin\b/i,
    ],
  },
];

const SAFE_CONTEXT = /\b(never|do not|don't|dont|should not|shouldn't)\s+(share|send|give|tell)\b/i;

/** Rule-based scan. Warnings only, never final verdicts. */
export function scanMessage(text: string): RuleFlag[] {
  const found: RuleFlag[] = [];
  for (const rule of RULES) {
    if (rule.kind === "credential_request" && SAFE_CONTEXT.test(text)) continue;
    if (rule.patterns.some((p) => p.test(text))) {
      found.push({ kind: rule.kind, risk: rule.risk, reason: rule.reason });
    }
  }
  return found;
}
