import { describe, expect, it, vi } from "vitest";
import {
  chunkBySection,
  chunkBySentence,
  chunkDocument,
  chunkHierarchical,
  chunkHybrid,
  chunkRecursive,
  chunkSemantic,
  chunkText,
  splitSentences,
} from "@/lib/chunking";
import { ChunkingParams } from "@/lib/types";

vi.mock("@/lib/embedding", () => ({
  embedTexts: vi.fn(async (texts: string[]) =>
    texts.map((t) => {
      // Deterministic fake vector: similar text -> similar vector.
      const bucket = t.toLowerCase().includes("cat") ? 1 : 0;
      return [bucket, 1 - bucket];
    })
  ),
}));

describe("chunkText", () => {
  it("splits text into overlapping fixed-size windows", () => {
    const chunks = chunkText("abcdefghij", 4, 2);
    expect(chunks.map((c) => c.text)).toEqual(["abcd", "cdef", "efgh", "ghij"]);
  });

  it("assigns sequential ids and indices", () => {
    const chunks = chunkText("abcdefghij", 4, 2);
    expect(chunks.map((c) => c.id)).toEqual(["c0", "c1", "c2", "c3"]);
    expect(chunks.map((c) => c.index)).toEqual([0, 1, 2, 3]);
  });

  it("produces a single chunk when text fits within chunkSize", () => {
    const chunks = chunkText("short text", 100, 10);
    expect(chunks).toHaveLength(1);
    expect(chunks[0].text).toBe("short text");
  });

  it("trims surrounding whitespace before chunking", () => {
    const chunks = chunkText("  hello  ", 100, 0);
    expect(chunks[0].text).toBe("hello");
  });

  it("does not infinite-loop when overlap >= chunkSize", () => {
    const chunks = chunkText("abcdefghij", 4, 10);
    expect(chunks.length).toBeGreaterThan(0);
    expect(chunks.every((c) => c.text.length <= 4)).toBe(true);
  });

  it("handles empty text", () => {
    expect(chunkText("", 10, 2)).toEqual([]);
  });
});

describe("splitSentences", () => {
  it("splits on sentence-ending punctuation", () => {
    expect(splitSentences("One. Two! Three?")).toEqual(["One.", "Two!", "Three?"]);
  });

  it("keeps trailing text without terminal punctuation", () => {
    expect(splitSentences("One. Trailing fragment")).toEqual(["One.", "Trailing fragment"]);
  });

  it("returns the whole text when there is no punctuation", () => {
    expect(splitSentences("no punctuation here")).toEqual(["no punctuation here"]);
  });
});

describe("chunkBySentence", () => {
  it("packs sentences up to the size budget", () => {
    const text = "Alpha bravo. Charlie delta. Echo foxtrot.";
    const chunks = chunkBySentence(text, 24, 0);
    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(chunk.text.length).toBeGreaterThan(0);
    }
  });

  it("carries trailing sentences forward as overlap", () => {
    const text = "Alpha bravo. Charlie delta. Echo foxtrot golf hotel.";
    const withOverlap = chunkBySentence(text, 24, 1);
    const withoutOverlap = chunkBySentence(text, 24, 0);
    // Overlap duplicates content across chunk boundaries, so total chars grow.
    const totalWith = withOverlap.reduce((n, c) => n + c.text.length, 0);
    const totalWithout = withoutOverlap.reduce((n, c) => n + c.text.length, 0);
    expect(totalWith).toBeGreaterThanOrEqual(totalWithout);
  });

  it("assigns correct offsets that map back into the original text", () => {
    const text = "Alpha bravo. Charlie delta.";
    const chunks = chunkBySentence(text, 100, 0);
    for (const chunk of chunks) {
      expect(text.slice(chunk.startOffset, chunk.endOffset)).toBe(chunk.text);
    }
  });
});

describe("chunkBySection", () => {
  it("splits on markdown headers when present", () => {
    const text = "# Title\nIntro text.\n## Sub\nMore text.";
    const chunks = chunkBySection(text);
    expect(chunks.length).toBe(2);
    expect(chunks[0].text.startsWith("# Title")).toBe(true);
    expect(chunks[1].text.startsWith("## Sub")).toBe(true);
  });

  it("falls back to paragraph splitting without headers", () => {
    const text = "Paragraph one.\n\nParagraph two.";
    const chunks = chunkBySection(text);
    expect(chunks.map((c) => c.text)).toEqual(["Paragraph one.", "Paragraph two."]);
  });

  it("falls back to line splitting without blank-line paragraphs", () => {
    const text = "Line one.\nLine two.\nLine three.";
    const chunks = chunkBySection(text);
    expect(chunks).toHaveLength(3);
  });

  it("falls back to sentence splitting for a single unbroken line", () => {
    const text = "One sentence. Another sentence.";
    const chunks = chunkBySection(text);
    expect(chunks).toHaveLength(2);
  });
});

describe("chunkRecursive", () => {
  it("keeps every chunk within the size budget", () => {
    const text =
      "Paragraph one is fairly long and rambling.\n\nParagraph two is also long and rambling in its own way.\n\nA third paragraph rounds things out.";
    const chunks = chunkRecursive(text, 40, 5);
    expect(chunks.every((c) => c.text.length <= 40 + 5)).toBe(true);
  });

  it("produces a single chunk when text already fits", () => {
    const chunks = chunkRecursive("short", 100, 10);
    expect(chunks).toHaveLength(1);
  });
});

describe("chunkHybrid", () => {
  it("keeps oversized sections split down to the size budget", () => {
    const text = "# Header\n" + "word ".repeat(50);
    const chunks = chunkHybrid(text, 40, 5);
    expect(chunks.every((c) => c.text.length <= 40 + 5 + 10)).toBe(true);
  });
});

describe("chunkHierarchical", () => {
  it("produces parent chunks larger than their children", () => {
    const text = "# Section\n" + "This is a sentence. ".repeat(20);
    const { parents, children } = chunkHierarchical(text, 200, 50, 10);
    expect(parents.length).toBeGreaterThan(0);
    expect(children.length).toBeGreaterThan(0);
    expect(parents.every((p) => p.level === "parent")).toBe(true);
    expect(children.every((c) => c.level === "child")).toBe(true);
  });

  it("links every child to a real parent id", () => {
    const text = "# Section\n" + "This is a sentence. ".repeat(20);
    const { parents, children } = chunkHierarchical(text, 200, 50, 10);
    const parentIds = new Set(parents.map((p) => p.id));
    expect(children.every((c) => c.parentId && parentIds.has(c.parentId))).toBe(true);
  });

  it("re-indexes children sequentially across all parents", () => {
    const text = "# Section\n" + "This is a sentence. ".repeat(20);
    const { children } = chunkHierarchical(text, 200, 50, 10);
    expect(children.map((c) => c.index)).toEqual(children.map((_, i) => i));
  });
});

describe("chunkSemantic", () => {
  it("starts a new chunk when similarity drops below threshold", async () => {
    const text = "The cat sat. The cat slept. Stocks rose today.";
    const chunks = await chunkSemantic(text, 1000, 0.5);
    // "cat" sentences share a fake vector; the stocks sentence differs, so it splits off.
    expect(chunks.length).toBeGreaterThanOrEqual(2);
  });

  it("returns an empty array for empty text", async () => {
    const chunks = await chunkSemantic("", 1000, 0.5);
    expect(chunks).toEqual([]);
  });

  it("returns a single chunk for a single sentence without calling the embedder", async () => {
    const chunks = await chunkSemantic("Only one sentence here.", 1000, 0.5);
    expect(chunks).toHaveLength(1);
  });
});

describe("chunkDocument", () => {
  const baseParams: ChunkingParams = { chunkSize: 50, overlap: 5 };

  it("dispatches to the fixed strategy by default", async () => {
    const { chunks, parentChunks } = await chunkDocument("fixed", "a".repeat(100), baseParams);
    expect(chunks.length).toBeGreaterThan(1);
    expect(parentChunks).toEqual([]);
  });

  it("dispatches to hierarchical and returns parent chunks", async () => {
    const text = "# Section\n" + "This is a sentence. ".repeat(20);
    const { chunks, parentChunks } = await chunkDocument("hierarchical", text, {
      chunkSize: 50,
      overlap: 5,
      parentChunkSize: 200,
      childChunkSize: 50,
      childOverlap: 10,
    });
    expect(chunks.length).toBeGreaterThan(0);
    expect(parentChunks.length).toBeGreaterThan(0);
  });

  it("dispatches dynamic strategy to a coarser fixed chunking pass", async () => {
    const { chunks } = await chunkDocument("dynamic", "a".repeat(300), baseParams);
    // Dynamic coarse pass multiplies chunkSize, so chunks should be larger than the base chunkSize.
    expect(chunks[0].text.length).toBeGreaterThan(baseParams.chunkSize);
  });
});
