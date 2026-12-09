import type { ZodType, ZodTypeDef } from "zod";

export type Schema<T> = ZodType<T, ZodTypeDef, unknown>;

/**
 * The only file that talks to an AI provider. Default: Google Gemini (free tier).
 * To swap providers, replace `generate()` below and keep everything else.
 * LLM_API_KEY is optional. Without it the app runs in no-AI mode.
 */

export class LlmError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LlmError";
  }
}

export function isAiEnabled(): boolean {
  return Boolean(process.env.LLM_API_KEY?.trim());
}

const MODEL = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";

interface Part {
  text?: string;
  inline_data?: { mime_type: string; data: string };
}

async function generate(parts: Part[], timeoutMs: number): Promise<string> {
  const key = process.env.LLM_API_KEY?.trim();
  if (!key) throw new LlmError("No AI key configured");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: { responseMimeType: "application/json", temperature: 0 },
      }),
      signal: controller.signal,
    });
    if (!res.ok) throw new LlmError(`AI request failed (${res.status})`);
    const json = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
    if (!text.trim()) throw new LlmError("Empty AI response");
    return text;
  } catch (err) {
    if (err instanceof LlmError) throw err;
    throw new LlmError("AI request failed or timed out");
  } finally {
    clearTimeout(timer);
  }
}

function parseStrict<T>(raw: string, schema: Schema<T>): T {
  const cleaned = raw.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  let data: unknown;
  try {
    data = JSON.parse(cleaned);
  } catch {
    throw new LlmError("AI did not return valid JSON");
  }
  const parsed = schema.safeParse(data);
  if (!parsed.success) throw new LlmError("AI returned unexpected fields");
  return parsed.data;
}

async function withRetry<T>(run: () => Promise<string>, schema: Schema<T>): Promise<T> {
  try {
    return parseStrict(await run(), schema);
  } catch (err) {
    // One retry, only for invalid output. Timeouts and HTTP errors fail fast.
    if (err instanceof LlmError && /JSON|unexpected/.test(err.message)) return parseStrict(await run(), schema);
    throw err;
  }
}

export async function callVisionJson<T>(opts: {
  prompt: string;
  image: { mime: string; data: Buffer };
  schema: Schema<T>;
  timeoutMs?: number;
}): Promise<T> {
  const timeout = opts.timeoutMs ?? 20000;
  const parts: Part[] = [
    { text: opts.prompt },
    { inline_data: { mime_type: opts.image.mime, data: opts.image.data.toString("base64") } },
  ];
  return withRetry(() => generate(parts, timeout), opts.schema);
}

export async function callTextJson<T>(opts: { prompt: string; schema: Schema<T>; timeoutMs?: number }): Promise<T> {
  return withRetry(() => generate([{ text: opts.prompt }], opts.timeoutMs ?? 6000), opts.schema);
}
