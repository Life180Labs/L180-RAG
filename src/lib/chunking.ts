import { Chunk, ChunkingParams, ChunkingStrategy } from "@/lib/types";
import { embedTexts } from "@/lib/embedding";
import { cosineSimilarity } from "@/lib/similarity";
import {
  DEFAULT_CHILD_CHUNK_SIZE,
  DEFAULT_CHILD_OVERLAP,
  DEFAULT_PARENT_CHUNK_SIZE,
  DEFAULT_SEMANTIC_THRESHOLD,
  DEFAULT_SENTENCE_OVERLAP,
  DYNAMIC_COARSE_MULTIPLIER,
} from "@/lib/constants";

const RECURSIVE_SEPARATORS = ["\n\n", "\n", ". ", " ", ""];
const SECTION_SAFETY_CAP = 3000;

/** Fixed-size sliding window over raw characters. */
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

/**
 * Heuristic sentence splitter (regex on ./!/? boundaries). Doesn't handle
 * abbreviations or decimals perfectly — an intentional simplification, same
 * spirit as the topTerms approximation.
 */
export function splitSentences(text: string): string[] {
  const matches = text.match(/[^.!?]+[.!?]+(\s+|$)|[^.!?]+$/g);
  return (matches ?? [text]).map((s) => s.trim()).filter(Boolean);
}

function buildChunksFromPieces(
  original: string,
  pieces: string[],
  idPrefix = "c"
): Chunk[] {
  const chunks: Chunk[] = [];
  let cursor = 0;
  for (const piece of pieces) {
    const trimmedPiece = piece.trim();
    if (!trimmedPiece) continue;
    const idx = original.indexOf(trimmedPiece, Math.max(0, cursor - 50));
    const start = idx === -1 ? cursor : idx;
    const end = start + trimmedPiece.length;
    chunks.push({
      id: `${idPrefix}${chunks.length}`,
      index: chunks.length,
      text: trimmedPiece,
      startOffset: start,
      endOffset: end,
    });
    cursor = end;
  }
  return chunks;
}

/** Packs sentences sequentially into chunks up to chunkSize chars, with a trailing-sentence overlap. */
export function chunkBySentence(
  text: string,
  chunkSize: number,
  sentenceOverlap: number
): Chunk[] {
  const trimmed = text.trim();
  const sentences = splitSentences(trimmed);
  const pieces: string[] = [];
  let buffer: string[] = [];
  let bufferLen = 0;

  const flush = () => {
    if (buffer.length > 0) pieces.push(buffer.join(" "));
  };

  for (const sentence of sentences) {
    if (bufferLen + sentence.length > chunkSize && buffer.length > 0) {
      flush();
      const carryOver = sentenceOverlap > 0 ? buffer.slice(-sentenceOverlap) : [];
      buffer = [...carryOver];
      bufferLen = buffer.reduce((n, s) => n + s.length, 0);
    }
    buffer.push(sentence);
    bufferLen += sentence.length;
  }
  flush();

  return buildChunksFromPieces(trimmed, pieces);
}

/** Splits on markdown headers, else blank-line paragraphs, else lines, else sentences. */
function splitSections(text: string): string[] {
  const headerSplit = text.split(/\n(?=#{1,6}\s)/);
  if (headerSplit.length > 1) return headerSplit.map((s) => s.trim()).filter(Boolean);

  const paraSplit = text.split(/\n\s*\n/);
  if (paraSplit.length > 1) return paraSplit.map((s) => s.trim()).filter(Boolean);

  const lineSplit = text.split(/\n/).filter((s) => s.trim().length > 0);
  if (lineSplit.length > 1) return lineSplit.map((s) => s.trim());

  return splitSentences(text);
}

/** Recursively splits text on a hierarchy of separators until pieces fit chunkSize. */
function splitRecursive(
  text: string,
  chunkSize: number,
  separators: string[] = RECURSIVE_SEPARATORS
): string[] {
  if (text.length <= chunkSize) return [text];

  const [sep, ...rest] = separators;
  if (sep === undefined) {
    const pieces: string[] = [];
    for (let i = 0; i < text.length; i += chunkSize) pieces.push(text.slice(i, i + chunkSize));
    return pieces;
  }

  const parts = sep === "" ? text.split("") : text.split(sep);
  const result: string[] = [];
  parts.forEach((part, i) => {
    if (part.length === 0) return;
    const withSep = sep !== "" && i < parts.length - 1 ? part + sep : part;
    if (withSep.length <= chunkSize) {
      result.push(withSep);
    } else {
      result.push(...splitRecursive(withSep, chunkSize, rest));
    }
  });
  return result;
}

/** Greedily merges small pieces into chunks up to chunkSize, carrying a character-overlap tail forward. */
function mergeSplits(pieces: string[], chunkSize: number, overlap: number): string[] {
  const chunks: string[] = [];
  let buffer: string[] = [];
  let bufferLen = 0;

  const flush = () => {
    if (buffer.length > 0) chunks.push(buffer.join(""));
  };

  for (const piece of pieces) {
    if (bufferLen + piece.length > chunkSize && buffer.length > 0) {
      flush();
      const joined = buffer.join("");
      // Only carry an overlap tail forward if the flushed chunk is meaningfully
      // larger than the overlap window — otherwise "overlap" would just re-emit
      // the entire previous chunk verbatim as near-duplicate content.
      const overlapText =
        overlap > 0 && joined.length > overlap
          ? joined.slice(Math.max(0, joined.length - overlap))
          : "";
      buffer = overlapText ? [overlapText] : [];
      bufferLen = overlapText.length;
    }
    buffer.push(piece);
    bufferLen += piece.length;
  }
  flush();

  return chunks;
}

/** Structural sections as chunks (no size cap besides a technical safety net for the embedding call). */
export function chunkBySection(text: string): Chunk[] {
  const trimmed = text.trim();
  const sections = splitSections(trimmed);
  const pieces: string[] = [];
  for (const section of sections) {
    if (section.length <= SECTION_SAFETY_CAP) {
      pieces.push(section);
    } else {
      pieces.push(...mergeSplits(splitRecursive(section, SECTION_SAFETY_CAP), SECTION_SAFETY_CAP, 0));
    }
  }
  return buildChunksFromPieces(trimmed, pieces);
}

/** LangChain-style recursive character splitter: separator hierarchy + size-bounded merge. */
export function chunkRecursive(text: string, chunkSize: number, overlap: number): Chunk[] {
  const trimmed = text.trim();
  const pieces = mergeSplits(splitRecursive(trimmed, chunkSize), chunkSize, overlap);
  return buildChunksFromPieces(trimmed, pieces);
}

/** Section-based structure, with any oversized section recursively split to respect chunkSize. */
export function chunkHybrid(text: string, chunkSize: number, overlap: number): Chunk[] {
  const trimmed = text.trim();
  const sections = splitSections(trimmed);
  const pieces: string[] = [];
  for (const section of sections) {
    if (section.length <= chunkSize) {
      pieces.push(section);
    } else {
      pieces.push(...mergeSplits(splitRecursive(section, chunkSize), chunkSize, overlap));
    }
  }
  return buildChunksFromPieces(trimmed, pieces);
}

/**
 * Two-level "small-to-big" split: parent chunks follow document structure,
 * child chunks are small pieces within each parent. Only children get
 * embedded/searched; parents supply grounding context at retrieval time.
 */
export function chunkHierarchical(
  text: string,
  parentChunkSize: number,
  childChunkSize: number,
  childOverlap: number
): { parents: Chunk[]; children: Chunk[] } {
  const trimmed = text.trim();
  const sections = splitSections(trimmed);
  const parentPieces: string[] = [];
  for (const section of sections) {
    if (section.length <= parentChunkSize) {
      parentPieces.push(section);
    } else {
      parentPieces.push(...mergeSplits(splitRecursive(section, parentChunkSize), parentChunkSize, 0));
    }
  }

  const parents = buildChunksFromPieces(trimmed, parentPieces, "p").map((c) => ({
    ...c,
    level: "parent" as const,
  }));

  const children: Chunk[] = [];
  for (const parent of parents) {
    const childPieces = mergeSplits(splitRecursive(parent.text, childChunkSize), childChunkSize, childOverlap);
    const parentChildren = buildChunksFromPieces(parent.text, childPieces, `${parent.id}-c`).map((c) => ({
      ...c,
      startOffset: parent.startOffset + c.startOffset,
      endOffset: parent.startOffset + c.endOffset,
      parentId: parent.id,
      level: "child" as const,
    }));
    children.push(...parentChildren);
  }

  return { parents, children: children.map((c, i) => ({ ...c, index: i })) };
}

/**
 * Groups consecutive sentences while adjacent-sentence embedding similarity
 * stays above threshold; a drop signals a topic shift and starts a new chunk.
 * Requires a real embedding call during chunking (by design, per this strategy).
 */
export async function chunkSemantic(
  text: string,
  maxChunkSize: number,
  threshold: number
): Promise<Chunk[]> {
  const trimmed = text.trim();
  const sentences = splitSentences(trimmed);
  if (sentences.length === 0) return [];
  if (sentences.length === 1) return buildChunksFromPieces(trimmed, sentences);

  const vectors = await embedTexts(sentences);
  const pieces: string[] = [];
  let buffer: string[] = [sentences[0]];
  let bufferLen = sentences[0].length;

  const flush = () => {
    if (buffer.length > 0) pieces.push(buffer.join(" "));
  };

  for (let i = 1; i < sentences.length; i++) {
    const similarity = cosineSimilarity(vectors[i - 1], vectors[i]);
    const wouldExceed = bufferLen + sentences[i].length > maxChunkSize;
    if (similarity < threshold || wouldExceed) {
      flush();
      buffer = [sentences[i]];
      bufferLen = sentences[i].length;
    } else {
      buffer.push(sentences[i]);
      bufferLen += sentences[i].length;
    }
  }
  flush();

  return buildChunksFromPieces(trimmed, pieces);
}

export interface ChunkResult {
  chunks: Chunk[];
  parentChunks: Chunk[];
}

export async function chunkDocument(
  strategy: ChunkingStrategy,
  text: string,
  params: ChunkingParams
): Promise<ChunkResult> {
  switch (strategy) {
    case "sentence":
      return {
        chunks: chunkBySentence(text, params.chunkSize, params.sentenceOverlap ?? DEFAULT_SENTENCE_OVERLAP),
        parentChunks: [],
      };
    case "section":
      return { chunks: chunkBySection(text), parentChunks: [] };
    case "recursive":
      return { chunks: chunkRecursive(text, params.chunkSize, params.overlap), parentChunks: [] };
    case "hybrid":
      return { chunks: chunkHybrid(text, params.chunkSize, params.overlap), parentChunks: [] };
    case "semantic": {
      const chunks = await chunkSemantic(
        text,
        params.chunkSize,
        params.semanticThreshold ?? DEFAULT_SEMANTIC_THRESHOLD
      );
      return { chunks, parentChunks: [] };
    }
    case "hierarchical": {
      const { parents, children } = chunkHierarchical(
        text,
        params.parentChunkSize ?? DEFAULT_PARENT_CHUNK_SIZE,
        params.childChunkSize ?? DEFAULT_CHILD_CHUNK_SIZE,
        params.childOverlap ?? DEFAULT_CHILD_OVERLAP
      );
      return { chunks: children, parentChunks: parents };
    }
    case "dynamic":
      // Coarse first pass; refined near the query once a question is asked (see lib/dynamicChunking.ts).
      return {
        chunks: chunkText(text, params.chunkSize * DYNAMIC_COARSE_MULTIPLIER, params.overlap),
        parentChunks: [],
      };
    case "fixed":
    default:
      return { chunks: chunkText(text, params.chunkSize, params.overlap), parentChunks: [] };
  }
}
