import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const generateContentMock = vi.fn();
const GoogleGenAIMock = vi.fn().mockImplementation(() => ({
  models: { generateContent: generateContentMock },
}));

vi.mock("@google/genai", () => ({
  GoogleGenAI: GoogleGenAIMock,
}));

describe("gemini", () => {
  const originalKey = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    vi.resetModules();
    GoogleGenAIMock.mockClear();
    generateContentMock.mockReset();
  });

  afterEach(() => {
    process.env.GEMINI_API_KEY = originalKey;
  });

  it("throws when GEMINI_API_KEY is not set", async () => {
    delete process.env.GEMINI_API_KEY;
    const { getClient } = await import("@/lib/gemini");
    expect(() => getClient()).toThrow("GEMINI_API_KEY is not set.");
  });

  it("reuses a single client instance across calls", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    const { getClient } = await import("@/lib/gemini");
    getClient();
    getClient();
    expect(GoogleGenAIMock).toHaveBeenCalledTimes(1);
  });

  it("generateAnswer sends the system instruction and user prompt separately", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    generateContentMock.mockResolvedValue({ text: "the answer" });

    const { generateAnswer } = await import("@/lib/gemini");
    const result = await generateAnswer({ system: "sys prompt", user: "user question" });

    expect(result).toBe("the answer");
    expect(generateContentMock).toHaveBeenCalledWith(
      expect.objectContaining({
        contents: "user question",
        config: { systemInstruction: "sys prompt" },
      })
    );
  });

  it("generateAnswer falls back to an empty string when the response has no text", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    generateContentMock.mockResolvedValue({});

    const { generateAnswer } = await import("@/lib/gemini");
    const result = await generateAnswer({ system: "sys", user: "q" });
    expect(result).toBe("");
  });
});
