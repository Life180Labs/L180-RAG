import { describe, expect, it } from "vitest";
import { cosineSimilarity, topK } from "@/lib/similarity";
import { EmbeddedChunk } from "@/lib/types";

describe("cosineSimilarity", () => {
  it("returns 1 for identical vectors", () => {
    expect(cosineSimilarity([1, 2, 3], [1, 2, 3])).toBeCloseTo(1);
  });

  it("returns 0 for orthogonal vectors", () => {
    expect(cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0);
  });

  it("returns -1 for opposite vectors", () => {
    expect(cosineSimilarity([1, 0], [-1, 0])).toBeCloseTo(-1);
  });

  it("returns 0 when either vector is the zero vector", () => {
    expect(cosineSimilarity([0, 0], [1, 2])).toBe(0);
    expect(cosineSimilarity([1, 2], [0, 0])).toBe(0);
  });
});

function makeChunk(id: string, vector: number[]): EmbeddedChunk {
  return { id, index: 0, text: id, startOffset: 0, endOffset: 0, vector };
}

describe("topK", () => {
  const chunks: EmbeddedChunk[] = [
    makeChunk("a", [1, 0]),
    makeChunk("b", [0, 1]),
    makeChunk("c", [0.9, 0.1]),
  ];

  it("ranks chunks by descending similarity to the query vector", () => {
    const results = topK([1, 0], chunks, 3);
    expect(results.map((r) => r.id)).toEqual(["a", "c", "b"]);
  });

  it("attaches a score field to each result", () => {
    const results = topK([1, 0], chunks, 1);
    expect(results[0]).toHaveProperty("score");
    expect(results[0].score).toBeCloseTo(1);
  });

  it("respects the k limit", () => {
    expect(topK([1, 0], chunks, 2)).toHaveLength(2);
  });

  it("returns an empty array when there are no chunks", () => {
    expect(topK([1, 0], [], 3)).toEqual([]);
  });

  it("returns all chunks when k exceeds the chunk count", () => {
    expect(topK([1, 0], chunks, 100)).toHaveLength(3);
  });
});
