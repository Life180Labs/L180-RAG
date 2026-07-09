import { Chunk, DynamicRefinement, EmbeddedChunk } from "@/lib/types";
import { cosineSimilarity } from "@/lib/similarity";
import { chunkText } from "@/lib/chunking";
import { embedTexts } from "@/lib/embedding";

/**
 * Query-aware refinement: finds the single coarse chunk closest to the
 * question and re-splits just that region into finer chunks, leaving the
 * rest of the document at its original coarse granularity. Returns null if
 * there's nothing to refine (already fine enough, or no chunks at all).
 */
export async function refineChunksForQuery(
  coarseChunks: EmbeddedChunk[],
  questionVector: number[],
  fineChunkSize: number,
  fineOverlap: number
): Promise<{ updatedChunks: EmbeddedChunk[]; refinement: DynamicRefinement } | null> {
  if (coarseChunks.length === 0) return null;

  let best = coarseChunks[0];
  let bestScore = -Infinity;
  for (const chunk of coarseChunks) {
    const score = cosineSimilarity(questionVector, chunk.vector);
    if (score > bestScore) {
      bestScore = score;
      best = chunk;
    }
  }

  // Already close to the target fine size — not worth splitting further.
  if (best.text.length <= fineChunkSize * 1.5) return null;

  const rawFine = chunkText(best.text, fineChunkSize, fineOverlap);
  if (rawFine.length <= 1) return null;

  const fineChunks: Chunk[] = rawFine.map((c, i) => ({
    ...c,
    id: `${best.id}-r${i}`,
    startOffset: best.startOffset + c.startOffset,
    endOffset: best.startOffset + c.endOffset,
  }));

  const vectors = await embedTexts(fineChunks.map((c) => c.text));
  const fineEmbedded: EmbeddedChunk[] = fineChunks.map((c, i) => ({ ...c, vector: vectors[i] }));

  const updatedChunks = [...coarseChunks.filter((c) => c.id !== best.id), ...fineEmbedded];

  return {
    updatedChunks,
    refinement: { replacedIds: [best.id], addedChunks: fineChunks },
  };
}
