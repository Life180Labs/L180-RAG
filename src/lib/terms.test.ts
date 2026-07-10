import { describe, expect, it } from "vitest";
import { topTermsForChunk } from "@/lib/terms";

describe("topTermsForChunk", () => {
  it("ranks words by frequency, most frequent first", () => {
    const text = "apple apple apple banana banana cherry";
    const terms = topTermsForChunk(text);
    expect(terms[0][0]).toBe("apple");
    expect(terms[1][0]).toBe("banana");
  });

  it("normalizes counts to the max frequency (1.0 for the top term)", () => {
    const text = "apple apple apple banana";
    const terms = topTermsForChunk(text);
    expect(terms[0][1]).toBe(1);
  });

  it("filters out stopwords", () => {
    const text = "the quick brown fox and the lazy dog";
    const terms = topTermsForChunk(text, 10);
    const words = terms.map(([w]) => w);
    expect(words).not.toContain("the");
    expect(words).not.toContain("and");
  });

  it("filters out words with length <= 2", () => {
    const text = "ok go up to a big elephant";
    const terms = topTermsForChunk(text, 10);
    const words = terms.map(([w]) => w);
    expect(words.every((w) => w.length > 2)).toBe(true);
  });

  it("respects the limit parameter", () => {
    const text = "one two three four five six seven eight";
    expect(topTermsForChunk(text, 3)).toHaveLength(3);
  });

  it("returns an empty array for text with only stopwords", () => {
    expect(topTermsForChunk("the a an of to")).toEqual([]);
  });

  it("is case-insensitive", () => {
    const text = "Apple apple APPLE";
    const terms = topTermsForChunk(text);
    expect(terms).toHaveLength(1);
    expect(terms[0]).toEqual(["apple", 1]);
  });
});
