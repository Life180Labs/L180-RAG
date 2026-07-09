import { getClient } from "@/lib/gemini";
import { EvaluationResult, MetricScore } from "@/lib/types";
import { GEMINI_MODEL_ID } from "@/lib/constants";

const METRICS = [
  "correctness",
  "completeness",
  "faithfulness",
  "answerRelevance",
  "contextRelevance",
] as const;

function stripCodeFences(text: string): string {
  return text
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "");
}

/**
 * LLM-as-judge scoring: since there's no ground-truth answer to compare
 * against, an evaluator call (same Gemini model) scores the generated
 * answer against the question and the exact context it was grounded in.
 */
export async function evaluateAnswer(
  question: string,
  context: string,
  answer: string
): Promise<EvaluationResult> {
  const ai = getClient();

  const prompt = `You are an impartial evaluator scoring an AI-generated answer produced by a Retrieval-Augmented Generation (RAG) system.

QUESTION:
${question}

CONTEXT (retrieved chunks the answer should be grounded in):
${context}

GENERATED ANSWER:
${answer}

Score the answer from 0 to 100 on each dimension:
- correctness: Is the answer factually accurate and logically sound given the context?
- completeness: Does it fully address every part of the question, or leave gaps?
- faithfulness: Does it stick strictly to the context without inventing unsupported claims?
- answerRelevance: Does it directly address what was asked, without going off-topic?
- contextRelevance: Are the retrieved chunks actually relevant and sufficient to answer the question?

Respond with ONLY this JSON shape, no markdown fences, no extra commentary:
{"correctness":{"score":0,"justification":""},"completeness":{"score":0,"justification":""},"faithfulness":{"score":0,"justification":""},"answerRelevance":{"score":0,"justification":""},"contextRelevance":{"score":0,"justification":""}}`;

  const response = await ai.models.generateContent({
    model: GEMINI_MODEL_ID,
    contents: prompt,
    config: { responseMimeType: "application/json" },
  });

  const parsed = JSON.parse(stripCodeFences(response.text ?? "{}"));

  const result = {} as EvaluationResult;
  for (const metric of METRICS) {
    const entry = parsed[metric] ?? {};
    const score = Number(entry.score);
    result[metric] = {
      score: Number.isFinite(score) ? Math.max(0, Math.min(100, score)) : 0,
      justification: typeof entry.justification === "string" ? entry.justification : "",
    } satisfies MetricScore;
  }
  return result;
}
