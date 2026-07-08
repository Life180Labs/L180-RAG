const STOPWORDS = new Set([
  "the", "a", "an", "and", "or", "but", "of", "to", "in", "on", "for", "is",
  "are", "was", "were", "be", "been", "being", "it", "its", "this", "that",
  "these", "those", "with", "as", "by", "at", "from", "into", "about", "as",
  "not", "no", "so", "if", "then", "than", "we", "you", "your", "our", "they",
  "he", "she", "his", "her", "them", "their", "i", "my", "me", "do", "does",
  "did", "can", "could", "will", "would", "should", "may", "might", "have",
  "has", "had", "there", "here", "which", "who", "whom", "what", "when",
  "where", "why", "how", "also", "just", "more", "most", "some", "such",
  "each", "any", "all", "both", "each",
]);

/**
 * Approximates which words most shaped a chunk's embedding, using a simple
 * term-frequency heuristic against the chunk's own text (not true embedding
 * attribution — see plan notes on this being an illustrative simplification).
 */
export function topTermsForChunk(text: string, limit = 5): [string, number][] {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s']/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));

  const counts = new Map<string, number>();
  for (const word of words) {
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }

  const max = Math.max(1, ...counts.values());
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([word, count]) => [word, count / max]);
}
