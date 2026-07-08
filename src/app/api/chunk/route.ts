import { NextRequest, NextResponse } from "next/server";
import { getOrCreateSessionId, updateSession } from "@/lib/session";
import { chunkText } from "@/lib/chunking";
import { MIN_SOURCE_TEXT_LENGTH } from "@/lib/constants";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const text: string = body.text ?? "";
  const chunkSize: number = body.chunkSize;
  const overlap: number = body.overlap;

  if (text.trim().length < MIN_SOURCE_TEXT_LENGTH) {
    return NextResponse.json(
      { error: `Add at least ${MIN_SOURCE_TEXT_LENGTH} characters before chunking.` },
      { status: 400 }
    );
  }
  if (!Number.isFinite(chunkSize) || chunkSize < 20) {
    return NextResponse.json({ error: "Chunk size must be at least 20." }, { status: 400 });
  }
  if (!Number.isFinite(overlap) || overlap < 0 || overlap >= chunkSize) {
    return NextResponse.json(
      { error: "Overlap must be 0 or greater and smaller than the chunk size." },
      { status: 400 }
    );
  }

  const chunks = chunkText(text, chunkSize, overlap);
  const sessionId = await getOrCreateSessionId();
  updateSession(sessionId, {
    sourceText: text,
    chunkParams: { chunkSize, overlap },
    chunks,
    // re-chunking invalidates every downstream step
    embeddedChunks: [],
    topTerms: {},
    persistedAt: null,
    question: null,
    questionVector: null,
    retrieved: [],
    composedPrompt: null,
    answer: null,
  });

  return NextResponse.json({ chunks });
}
