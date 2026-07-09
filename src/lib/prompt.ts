import { ComposedPrompt, RetrievedChunk } from "@/lib/types";

export function composePrompt(
  question: string,
  retrievedChunks: RetrievedChunk[]
): ComposedPrompt {
  // Hierarchical retrieval: ground on parent context, deduping if multiple
  // matched children share the same parent so it isn't repeated verbatim.
  const seenParents = new Set<string>();
  const contextTexts: string[] = [];
  for (const chunk of retrievedChunks) {
    const text = chunk.parentText ?? chunk.text;
    if (chunk.parentText) {
      if (seenParents.has(chunk.parentText)) continue;
      seenParents.add(chunk.parentText);
    }
    contextTexts.push(text);
  }

  const context = contextTexts.map((text, i) => `[${i + 1}] ${text}`).join("\n\n");

  const system = [
    "You are a helpful assistant. Answer strictly using the CONTEXT below.",
    "If the answer is not contained in the context, say you do not know.",
    "",
    "CONTEXT:",
    context,
  ].join("\n");

  return { system, user: question };
}
