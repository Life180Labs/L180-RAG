import { NextResponse } from "next/server";
import { getOrCreateSessionId, getSession, updateSession } from "@/lib/session";
import { generateAnswer } from "@/lib/gemini";
import { GEMINI_MODEL_ID } from "@/lib/constants";

export const runtime = "nodejs";

export async function POST() {
  const sessionId = await getOrCreateSessionId();
  const session = getSession(sessionId);

  if (session.composedPrompt === null) {
    return NextResponse.json(
      { error: "Compose the prompt before generating an answer." },
      { status: 400 }
    );
  }

  try {
    const answer = await generateAnswer(session.composedPrompt);
    updateSession(sessionId, { answer });
    return NextResponse.json({ answer, model: GEMINI_MODEL_ID });
  } catch (e) {
    const detail = e instanceof Error ? e.message : "Unknown error";
    return NextResponse.json(
      { error: "Gemini request failed", detail },
      { status: 502 }
    );
  }
}
