import { describe, expect, it, vi } from "vitest";
import { refineChunksForQuery } from "@/lib/dynamicChunking";
import { EmbeddedChunk } from "@/lib/types";

vi.mock("@/lib/embedding", () => ({
  embedTexts: vi.fn(async (texts: string[]) => texts.map(() => [0, 0])),
}));

function makeChunk(overrides: Partial<EmbeddedChunk> = {}): EmbeddedChunk {
  return {
    id: "c0",
    index: 0,
    text: "a".repeat(200),
    startOffset: 0,
    endOffset: 200,
    vector: [1, 0],
    ...overrides,
  };
}

describe("refineChunksForQuery", () => {
  it("returns null when there are no coarse chunks", async () => {
    const result = await refineChunksForQuery([], [1, 0], 50, 5);
    expect(result).toBeNull();
  });

  it("returns null when the closest chunk is already close to the fine size", async () => {
    const chunks = [makeChunk({ text: "short text", vector: [1, 0] })];
    const result = await refineChunksForQuery(chunks, [1, 0], 50, 5);
    expect(result).toBeNull();
  });

  it("refines the single closest chunk into finer sub-chunks", async () => {
    const near = makeChunk({ id: "near", text: "b".repeat(300), vector: [1, 0] });
    const far = makeChunk({ id: "far", text: "c".repeat(300), vector: [0, 1] });
    const result = await refineChunksForQuery([near, far], [1, 0], 50, 5);

    expect(result).not.toBeNull();
    expect(result!.refinement.replacedIds).toEqual(["near"]);
    // The far chunk survives untouched; the near chunk is replaced by finer pieces.
    expect(result!.updatedChunks.some((c) => c.id === "far")).toBe(true);
    expect(result!.updatedChunks.some((c) => c.id === "near")).toBe(false);
    expect(result!.refinement.addedChunks.length).toBeGreaterThan(1);
  });

  it("offsets refined chunks relative to the original chunk's position in the document", async () => {
    const near = makeChunk({ id: "near", text: "b".repeat(300), vector: [1, 0], startOffset: 1000 });
    const result = await refineChunksForQuery([near], [1, 0], 50, 5);
    expect(result!.refinement.addedChunks[0].startOffset).toBeGreaterThanOrEqual(1000);
  });
});
