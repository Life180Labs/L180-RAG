import { NextResponse } from "next/server";
import { getOrCreateSessionId, getSession, updateSession } from "@/lib/session";

export const runtime = "nodejs";

export async function POST() {
  const sessionId = await getOrCreateSessionId();
  const session = getSession(sessionId);

  if (session.embeddedChunks.length === 0) {
    return NextResponse.json(
      { error: "Create embeddings before saving to the vector store." },
      { status: 400 }
    );
  }

  const persistedAt = Date.now();
  updateSession(sessionId, { persistedAt });

  return NextResponse.json({
    storedCount: session.embeddedChunks.length,
    dims: session.embeddedChunks[0].vector.length,
    persistedAt,
  });
}
