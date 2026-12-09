/** Lowercase, strip punctuation and extra spaces so names compare fairly. */
export function normalize(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Remove spaces and dashes so "LIC-48213" equals "lic 48213". */
export function normalizeId(input: string): string {
  return input.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const curr = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    prev = curr;
  }
  return prev[b.length];
}

/** Similarity between 0 and 1 after normalizing. Word order is ignored. */
export function similarity(a: string, b: string): number {
  const sort = (s: string) => normalize(s).split(" ").filter(Boolean).sort().join(" ");
  const x = sort(a);
  const y = sort(b);
  if (!x.length && !y.length) return 1;
  const max = Math.max(x.length, y.length);
  return 1 - levenshtein(x, y) / max;
}
