import { beforeEach, describe, expect, it, vi } from "vitest";

const pipelineMock = vi.fn();

vi.mock("@huggingface/transformers", () => ({
  pipeline: (...args: unknown[]) => pipelineMock(...args),
  env: { cacheDir: "", allowRemoteModels: false },
}));

describe("embedding", () => {
  beforeEach(() => {
    vi.resetModules();
    pipelineMock.mockReset();
  });

  it("embedTexts returns one vector per input text", async () => {
    const extractor = vi.fn(async (texts: string[]) => ({
      tolist: () => texts.map(() => [0.1, 0.2, 0.3]),
    }));
    pipelineMock.mockResolvedValue(extractor);

    const { embedTexts } = await import("@/lib/embedding");
    const vectors = await embedTexts(["a", "b"]);
    expect(vectors).toEqual([
      [0.1, 0.2, 0.3],
      [0.1, 0.2, 0.3],
    ]);
  });

  it("embedText returns a single vector", async () => {
    const extractor = vi.fn(async () => ({ tolist: () => [[0.5, 0.5]] }));
    pipelineMock.mockResolvedValue(extractor);

    const { embedText } = await import("@/lib/embedding");
    const vector = await embedText("solo");
    expect(vector).toEqual([0.5, 0.5]);
  });

  it("only creates the extractor pipeline once across multiple calls", async () => {
    const extractor = vi.fn(async (texts: string[]) => ({
      tolist: () => texts.map(() => [0, 0]),
    }));
    pipelineMock.mockResolvedValue(extractor);

    const { embedTexts } = await import("@/lib/embedding");
    await embedTexts(["a"]);
    await embedTexts(["b"]);
    expect(pipelineMock).toHaveBeenCalledTimes(1);
  });
});
