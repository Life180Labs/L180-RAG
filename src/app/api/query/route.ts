import { NextRequest, NextResponse } from "next/server";
import { getOrCreateSessionId, getSession, updateSession } from "@/lib/session";
import { embedText } from "@/lib/embedding";
import { refineChunksForQuery } from "@/lib/dynamicChunking";
import { DynamicRefinement } from "@/lib/types";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const sessionId = await getOrCreateSessionId();
  const session = getSession(sessionId);

  if (session.persistedAt === null) {
    return NextResponse.json(
      { error: "Save chunks to the vector store before asking a question." },
      { status: 400 }
    );
  }

  const body = await req.json();
  const question: string = (body.question ?? "").trim();
  if (question.length === 0) {
    return NextResponse.json({ error: "Enter a question first." }, { status: 400 });
  }

  const questionVector = await embedText(question);

  let dynamicRefinement: DynamicRefinement | null = null;
  let embeddedChunks = session.embeddedChunks;

  if (session.chunkingStrategy === "dynamic" && session.chunkingParams) {
    const result = await refineChunksForQuery(
      session.embeddedChunks,
      questionVector,
      session.chunkingParams.chunkSize,
      session.chunkingParams.overlap
    );
    if (result) {
      embeddedChunks = result.updatedChunks;
      dynamicRefinement = result.refinement;
    }
  }

  updateSession(sessionId, {
    question,
    questionVector,
    embeddedChunks,
    dynamicRefinement,
    retrieved: [],
    composedPrompt: null,
    answer: null,
    evaluation: null,
  });

  return NextResponse.json({ question, dynamicRefinement });
}
