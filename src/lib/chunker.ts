import type { BookChunk } from "./types";

/**
 * Cleanly split page text into non-empty lines suitable for highlighting in the source viewer.
 */
export function splitIntoLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .flatMap((raw) => {
      const trimmed = raw.trim();
      if (!trimmed) return [];
      // If a single paragraph is very long, split into sentence-like segments for clean highlighting
      if (trimmed.length > 180) {
        const parts = trimmed.split(/(?<=[.!?।])\s+/);
        return parts.map((p) => p.trim()).filter(Boolean);
      }
      return [trimmed];
    })
    .filter((line) => line.length > 0);
}

/**
 * Build simple token set supporting both Tamil Unicode and ASCII words.
 */
function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}

/**
 * Retrieve the most relevant pages for a user's question.
 * Keeps total prompt compact so Sarvam 105B responds fast and cites accurately.
 * For small books (<= 10 pages), includes every page so nothing is missed.
 */
export function selectRelevantChunks(
  chunks: BookChunk[],
  question: string,
  maxChars = 18000
): BookChunk[] {
  if (chunks.length === 0) return [];

  const totalChars = chunks.reduce((sum, c) => sum + c.text.length, 0);
  if (totalChars <= maxChars) {
    return [...chunks].sort((a, b) => a.pageNumber - b.pageNumber);
  }

  const qTokens = new Set(tokenize(question));
  const scored = chunks.map((chunk) => {
    const cTokens = tokenize(chunk.text);
    let score = 0;
    for (const tok of cTokens) {
      if (qTokens.has(tok)) score += 2;
    }
    const lowerText = chunk.text.toLowerCase();
    for (const q of qTokens) {
      if (q.length >= 3 && lowerText.includes(q)) score += 1;
    }
    return { chunk, score };
  });

  scored.sort((a, b) => b.score - a.score || a.chunk.pageNumber - b.chunk.pageNumber);

  const selected: BookChunk[] = [];
  let used = 0;
  for (const item of scored) {
    if (used + item.chunk.text.length > maxChars && selected.length >= 2) break;
    selected.push(item.chunk);
    used += item.chunk.text.length;
  }

  return selected.sort((a, b) => a.pageNumber - b.pageNumber);
}

/**
 * Normalize text for substring matching when highlighting citations.
 */
export function normalizeForMatch(text: string): string {
  return text.toLowerCase().replace(/\s+/g, " ").trim();
}

