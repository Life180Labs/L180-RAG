import { NextResponse } from "next/server";
import { getOrCreateSessionId, getSession, updateSession } from "@/lib/session";
import { embedTexts } from "@/lib/embedding";
import { topTermsForChunk } from "@/lib/terms";
import { EmbeddedChunk } from "@/lib/types";

export const runtime = "nodejs";

export async function POST() {
  const sessionId = await getOrCreateSessionId();
  const session = getSession(sessionId);

  if (session.chunks.length === 0) {
    return NextResponse.json(
      { error: "Chunk the document before creating embeddings." },
      { status: 400 }
    );
  }

  const vectors = await embedTexts(session.chunks.map((c) => c.text));
  const embeddedChunks: EmbeddedChunk[] = session.chunks.map((chunk, i) => ({
    ...chunk,
    vector: vectors[i],
  }));

  const topTerms: Record<string, [string, number][]> = {};
  for (const chunk of session.chunks) {
    topTerms[chunk.id] = topTermsForChunk(chunk.text);
  }

  updateSession(sessionId, {
    embeddedChunks,
    topTerms,
    persistedAt: null,
    question: null,
    questionVector: null,
    retrieved: [],
    composedPrompt: null,
    answer: null,
    evaluation: null,
  });

  return NextResponse.json({
    embeddedChunks,
    dims: vectors[0]?.length ?? 0,
    topTerms,
  });
}
