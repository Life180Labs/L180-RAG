import { Chunk } from "@/lib/types";

export function chunkText(text: string, chunkSize: number, overlap: number): Chunk[] {
  const trimmed = text.trim();
  const step = Math.max(chunkSize - overlap, 1);
  const chunks: Chunk[] = [];

  let start = 0;
  let index = 0;
  while (start < trimmed.length) {
    const end = Math.min(start + chunkSize, trimmed.length);
    chunks.push({
      id: `c${index}`,
      index,
      text: trimmed.slice(start, end),
      startOffset: start,
      endOffset: end,
    });
    if (end === trimmed.length) break;
    start += step;
    index += 1;
  }

  return chunks;
}
