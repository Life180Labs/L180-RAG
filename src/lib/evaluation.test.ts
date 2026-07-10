import { describe, expect, it, vi } from "vitest";
import { evaluateAnswer } from "@/lib/evaluation";

const generateContentMock = vi.fn();

vi.mock("@/lib/gemini", () => ({
  getClient: () => ({
    models: { generateContent: generateContentMock },
  }),
}));

describe("evaluateAnswer", () => {
  it("parses a well-formed JSON judge response into scores", async () => {
    generateContentMock.mockResolvedValue({
      text: JSON.stringify({
        correctness: { score: 90, justification: "accurate" },
        completeness: { score: 80, justification: "mostly complete" },
        faithfulness: { score: 100, justification: "grounded" },
        answerRelevance: { score: 70, justification: "on topic" },
        contextRelevance: { score: 60, justification: "decent context" },
      }),
    });

    const result = await evaluateAnswer("Q?", "context", "answer");
    expect(result.correctness).toEqual({ score: 90, justification: "accurate" });
    expect(result.contextRelevance.score).toBe(60);
  });

  it("strips markdown code fences before parsing", async () => {
    generateContentMock.mockResolvedValue({
      text: "```json\n" + JSON.stringify({ correctness: { score: 50, justification: "" } }) + "\n```",
    });

    const result = await evaluateAnswer("Q?", "context", "answer");
    expect(result.correctness.score).toBe(50);
  });

  it("clamps out-of-range scores into 0-100", async () => {
    generateContentMock.mockResolvedValue({
      text: JSON.stringify({ correctness: { score: 500, justification: "" } }),
    });

    const result = await evaluateAnswer("Q?", "context", "answer");
    expect(result.correctness.score).toBe(100);
  });

  it("defaults missing metrics to a score of 0 with empty justification", async () => {
    generateContentMock.mockResolvedValue({ text: "{}" });

    const result = await evaluateAnswer("Q?", "context", "answer");
    expect(result.faithfulness).toEqual({ score: 0, justification: "" });
  });

  it("defaults non-numeric scores to 0", async () => {
    generateContentMock.mockResolvedValue({
      text: JSON.stringify({ correctness: { score: "not a number", justification: "bad" } }),
    });

    const result = await evaluateAnswer("Q?", "context", "answer");
    expect(result.correctness.score).toBe(0);
  });

  it("throws when the model response is not valid JSON", async () => {
    generateContentMock.mockResolvedValue({ text: "not json at all" });
    await expect(evaluateAnswer("Q?", "context", "answer")).rejects.toThrow();
  });
});
