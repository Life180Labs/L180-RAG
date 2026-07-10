import { describe, expect, it } from "vitest";
import { composePrompt } from "@/lib/prompt";
import { RetrievedChunk } from "@/lib/types";

function makeRetrieved(overrides: Partial<RetrievedChunk> = {}): RetrievedChunk {
  return {
    id: "c0",
    index: 0,
    text: "chunk text",
    startOffset: 0,
    endOffset: 10,
    vector: [1, 0],
    score: 0.9,
    ...overrides,
  };
}

describe("composePrompt", () => {
  it("carries the question through as the user message unchanged", () => {
    const result = composePrompt("What is X?", [makeRetrieved()]);
    expect(result.user).toBe("What is X?");
  });

  it("numbers each retrieved chunk in the context", () => {
    const result = composePrompt("Q", [
      makeRetrieved({ id: "c0", text: "first" }),
      makeRetrieved({ id: "c1", text: "second" }),
    ]);
    expect(result.system).toContain("[1] first");
    expect(result.system).toContain("[2] second");
  });

  it("uses parentText instead of text when present (small-to-big retrieval)", () => {
    const result = composePrompt("Q", [
      makeRetrieved({ text: "child text", parentText: "parent context" }),
    ]);
    expect(result.system).toContain("parent context");
    expect(result.system).not.toContain("child text");
  });

  it("dedupes chunks that share the same parentText", () => {
    const result = composePrompt("Q", [
      makeRetrieved({ id: "c0", parentText: "shared parent" }),
      makeRetrieved({ id: "c1", parentText: "shared parent" }),
    ]);
    const occurrences = result.system.split("shared parent").length - 1;
    expect(occurrences).toBe(1);
  });

  it("includes the grounding instruction and CONTEXT label", () => {
    const result = composePrompt("Q", [makeRetrieved()]);
    expect(result.system).toContain("Answer strictly using the CONTEXT below");
    expect(result.system).toContain("CONTEXT:");
  });

  it("produces an empty context section when there are no retrieved chunks", () => {
    const result = composePrompt("Q", []);
    expect(result.system.trim().endsWith("CONTEXT:")).toBe(true);
  });
});
