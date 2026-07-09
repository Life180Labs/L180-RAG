import { NextResponse } from "next/server";
import { getOrCreateSessionId, getSession, updateSession } from "@/lib/session";
import { generateAnswer } from "@/lib/gemini";
import { evaluateAnswer } from "@/lib/evaluation";
import { GEMINI_MODEL_ID } from "@/lib/constants";
import { EvaluationResult } from "@/lib/types";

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

    // Evaluation is a nice-to-have judge pass, not core to the answer itself —
    // if it fails (e.g. malformed JSON from the model), still show the answer.
    let evaluation: EvaluationResult | null = null;
    try {
      evaluation = await evaluateAnswer(
        session.question ?? "",
        session.composedPrompt.system,
        answer
      );
    } catch {
      evaluation = null;
    }

    updateSession(sessionId, { answer, evaluation });
    return NextResponse.json({ answer, model: GEMINI_MODEL_ID, evaluation });
  } catch (e) {
    const detail = e instanceof Error ? e.message : "Unknown error";
    return NextResponse.json(
      { error: "Gemini request failed", detail },
      { status: 502 }
    );
  }
}
