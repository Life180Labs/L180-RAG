import { NextRequest, NextResponse } from "next/server";
import { getOrCreateSessionId, updateSession } from "@/lib/session";
import { chunkDocument } from "@/lib/chunking";
import { MIN_SOURCE_TEXT_LENGTH } from "@/lib/constants";
import { ChunkingParams, ChunkingStrategy } from "@/lib/types";

export const runtime = "nodejs";

const STRATEGIES: ChunkingStrategy[] = [
  "fixed",
  "sentence",
  "section",
  "semantic",
  "recursive",
  "hybrid",
  "hierarchical",
  "dynamic",
];

function validateParams(
  strategy: ChunkingStrategy,
  params: ChunkingParams
): string | null {
  if (strategy === "section") return null;

  if (strategy === "hierarchical") {
    const { parentChunkSize = 0, childChunkSize = 0, childOverlap = 0 } = params;
    if (!Number.isFinite(parentChunkSize) || parentChunkSize < 40) {
      return "Parent chunk size must be at least 40.";
    }
    if (!Number.isFinite(childChunkSize) || childChunkSize < 20) {
      return "Child chunk size must be at least 20.";
    }
    if (childChunkSize >= parentChunkSize) {
      return "Child chunk size must be smaller than the parent chunk size.";
    }
    if (!Number.isFinite(childOverlap) || childOverlap < 0 || childOverlap >= childChunkSize) {
      return "Child overlap must be 0 or greater and smaller than the child chunk size.";
    }
    return null;
  }

  if (!Number.isFinite(params.chunkSize) || params.chunkSize < 20) {
    return "Chunk size must be at least 20.";
  }

  if (strategy === "sentence") {
    const sentenceOverlap = params.sentenceOverlap ?? 0;
    if (!Number.isFinite(sentenceOverlap) || sentenceOverlap < 0) {
      return "Sentence overlap must be 0 or greater.";
    }
    return null;
  }

  if (strategy === "semantic") {
    const threshold = params.semanticThreshold ?? 0;
    if (!Number.isFinite(threshold) || threshold < 0 || threshold > 1) {
      return "Semantic threshold must be between 0 and 1.";
    }
    return null;
  }

  // fixed, recursive, hybrid, dynamic all need a normal overlap < chunkSize
  if (!Number.isFinite(params.overlap) || params.overlap < 0 || params.overlap >= params.chunkSize) {
    return "Overlap must be 0 or greater and smaller than the chunk size.";
  }
  return null;
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const text: string = body.text ?? "";
  const strategy: ChunkingStrategy = STRATEGIES.includes(body.strategy) ? body.strategy : "fixed";
  const params: ChunkingParams = {
    chunkSize: body.chunkSize,
    overlap: body.overlap,
    sentenceOverlap: body.sentenceOverlap,
    semanticThreshold: body.semanticThreshold,
    parentChunkSize: body.parentChunkSize,
    childChunkSize: body.childChunkSize,
    childOverlap: body.childOverlap,
  };

  if (text.trim().length < MIN_SOURCE_TEXT_LENGTH) {
    return NextResponse.json(
      { error: `Add at least ${MIN_SOURCE_TEXT_LENGTH} characters before chunking.` },
      { status: 400 }
    );
  }

  const validationError = validateParams(strategy, params);
  if (validationError) {
    return NextResponse.json({ error: validationError }, { status: 400 });
  }

  const { chunks, parentChunks } = await chunkDocument(strategy, text, params);
  const sessionId = await getOrCreateSessionId();
  updateSession(sessionId, {
    sourceText: text,
    chunkingStrategy: strategy,
    chunkingParams: params,
    chunks,
    parentChunks,
    // re-chunking invalidates every downstream step
    embeddedChunks: [],
    topTerms: {},
    persistedAt: null,
    question: null,
    questionVector: null,
    dynamicRefinement: null,
    retrieved: [],
    composedPrompt: null,
    answer: null,
    evaluation: null,
  });

  return NextResponse.json({ chunks, parentChunks });
}
