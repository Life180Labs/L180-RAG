import { ComposedPrompt, RetrievedChunk } from "@/lib/types";

export function composePrompt(
  question: string,
  retrievedChunks: RetrievedChunk[]
): ComposedPrompt {
  const context = retrievedChunks
    .map((chunk, i) => `[${i + 1}] ${chunk.text}`)
    .join("\n\n");

  const system = [
    "You are a helpful assistant. Answer strictly using the CONTEXT below.",
    "If the answer is not contained in the context, say you do not know.",
    "",
    "CONTEXT:",
    context,
  ].join("\n");

  return { system, user: question };
}
