import { NextResponse } from "next/server";
import { getOrCreateSessionId, getSession, updateSession } from "@/lib/session";
import { composePrompt } from "@/lib/prompt";

export const runtime = "nodejs";

export async function POST() {
  const sessionId = await getOrCreateSessionId();
  const session = getSession(sessionId);

  if (session.retrieved.length === 0 || session.question === null) {
    return NextResponse.json(
      { error: "Retrieve chunks before composing the prompt." },
      { status: 400 }
    );
  }

  const composedPrompt = composePrompt(session.question, session.retrieved);
  updateSession(sessionId, { composedPrompt, answer: null, evaluation: null });

  return NextResponse.json(composedPrompt);
}
