import { NextRequest, NextResponse } from "next/server";
import { getOrCreateSessionId, getSession, updateSession } from "@/lib/session";
import { topK as computeTopK } from "@/lib/similarity";
import { MAX_TOP_K, MIN_TOP_K } from "@/lib/constants";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const sessionId = await getOrCreateSessionId();
  const session = getSession(sessionId);

  if (session.questionVector === null) {
    return NextResponse.json(
      { error: "Ask a question before retrieving." },
      { status: 400 }
    );
  }

  const body = await req.json();
  const k = Math.min(Math.max(body.topK ?? MIN_TOP_K, MIN_TOP_K), MAX_TOP_K);

  const retrieved = computeTopK(session.questionVector, session.embeddedChunks, k);

  updateSession(sessionId, { topK: k, retrieved, composedPrompt: null, answer: null });

  return NextResponse.json({ retrieved });
}
