import type { EduPdfPageChunk } from '../../types/eduHub.ts';

const STOPWORDS = new Set([
  'the', 'is', 'in', 'of', 'to', 'and', 'a', 'an', 'for', 'on', 'with', 'that', 'this',
  'what', 'which', 'how', 'why', 'who', 'where', 'when', 'from', 'by', 'as', 'are', 'be',
  'was', 'were', 'it', 'its', 'or', 'at', 'can', 'will', 'about', 'into', 'than',
  'এবং', 'ও', 'এর', 'থেকে', 'করে', 'করা', 'হয়', 'হয়ে', 'একটি', 'এই', 'সেই', 'কোন', 'কি', 'কী',
  'জন্য', 'সাথে', 'তার', 'যা', 'যে', 'বা', 'না', 'হবে', 'হতে', 'কেন', 'কিভাবে', 'বলো', 'দাও',
]);

/**
 * Tokenizes Bengali Unicode and Latin alphanumeric text cleanly for retrieval ranking.
 */
export function tokenizeAcademicText(input: string): string[] {
  const normalized = input
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!normalized) return [];
  return normalized
    .split(' ')
    .filter((tok) => tok.length >= 2 && !STOPWORDS.has(tok));
}

export interface RetrievedPdfChunk {
  chunk: EduPdfPageChunk;
  score: number;
  snippet: string;
}

/**
 * Lightweight BM25-inspired retrieval over page-indexed PDF chunks so answers
 * stay grounded in uploaded textbook pages and cite exact page numbers.
 */
export function retrieveRelevantPdfChunks(
  chunks: EduPdfPageChunk[],
  query: string,
  topK = 5
): RetrievedPdfChunk[] {
  if (!Array.isArray(chunks) || chunks.length === 0) return [];
  const queryTokens = tokenizeAcademicText(query);
  if (queryTokens.length === 0) {
    return chunks.slice(0, Math.min(topK, chunks.length)).map((chunk) => ({
      chunk,
      score: 1,
      snippet: buildSnippet(chunk.text, []),
    }));
  }

  const docCount = chunks.length;
  const docTokens = chunks.map((c) => tokenizeAcademicText(`${c.heading || ''} ${c.text}`));
  const avgLen =
    docTokens.reduce((sum, toks) => sum + toks.length, 0) / Math.max(1, docCount);

  const df = new Map<string, number>();
  for (const toks of docTokens) {
    const uniq = new Set(toks);
    for (const t of uniq) {
      df.set(t, (df.get(t) || 0) + 1);
    }
  }

  const k1 = 1.4;
  const b = 0.72;
  const uniqueQuery = Array.from(new Set(queryTokens));

  const scored: RetrievedPdfChunk[] = [];
  for (let i = 0; i < chunks.length; i += 1) {
    const toks = docTokens[i];
    if (toks.length === 0) continue;
    const tf = new Map<string, number>();
    for (const t of toks) tf.set(t, (tf.get(t) || 0) + 1);

    let score = 0;
    for (const qt of uniqueQuery) {
      const freq = tf.get(qt) || 0;
      if (freq === 0) {
        // Light prefix match for Bengali inflected words (e.g., সালোকসংশ্লেষণ / সালোকসংশ্লেষণের)
        if (qt.length >= 4) {
          for (const [dt, dfreq] of tf.entries()) {
            if (dt.startsWith(qt.slice(0, 4)) || qt.startsWith(dt.slice(0, 4))) {
              score += 0.35 * Math.min(2, dfreq);
              break;
            }
          }
        }
        continue;
      }
      const docFreq = df.get(qt) || 1;
      const idf = Math.log(1 + (docCount - docFreq + 0.5) / (docFreq + 0.5));
      const denom = freq + k1 * (1 - b + (b * toks.length) / Math.max(1, avgLen));
      score += idf * ((freq * (k1 + 1)) / denom);
    }

    if (score > 0) {
      scored.push({
        chunk: chunks[i],
        score: Number(score.toFixed(4)),
        snippet: buildSnippet(chunks[i].text, uniqueQuery),
      });
    }
  }

  scored.sort((a, bItem) => bItem.score - a.score);
  if (scored.length === 0) {
    // Fall back to first pages so user gets an honest grounded answer noting limited match
    return chunks.slice(0, Math.min(topK, chunks.length)).map((chunk) => ({
      chunk,
      score: 0,
      snippet: buildSnippet(chunk.text, []),
    }));
  }
  return scored.slice(0, topK);
}

function buildSnippet(text: string, queryTokens: string[]): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= 220) return clean;
  if (queryTokens.length > 0) {
    const lower = clean.toLowerCase();
    for (const qt of queryTokens) {
      const idx = lower.indexOf(qt);
      if (idx !== -1) {
        const start = Math.max(0, idx - 60);
        const end = Math.min(clean.length, idx + 160);
        return `${start > 0 ? '...' : ''}${clean.slice(start, end)}${end < clean.length ? '...' : ''}`;
      }
    }
  }
  return `${clean.slice(0, 210)}...`;
}

export function buildGroundedContextBlock(retrieved: RetrievedPdfChunk[]): string {
  return retrieved
    .map(
      (item) =>
        `[Page ${item.chunk.pageNumber}${item.chunk.heading ? ` — ${item.chunk.heading}` : ''}]\n${item.chunk.text.slice(0, 1800)}`
    )
    .join('\n\n---\n\n');
}
