import { beforeEach, describe, expect, it, vi } from "vitest";

function makeFakeJar() {
  const store = new Map<string, string>();
  return {
    get: (name: string) => (store.has(name) ? { name, value: store.get(name)! } : undefined),
    set: (name: string, value: string) => {
      store.set(name, value);
    },
  };
}

let currentJar = makeFakeJar();

vi.mock("next/headers", () => ({
  cookies: async () => currentJar,
}));

const generateAnswerMock = vi.fn();
const evaluateAnswerMock = vi.fn();

vi.mock("@/lib/gemini", () => ({
  generateAnswer: (...args: unknown[]) => generateAnswerMock(...args),
}));

vi.mock("@/lib/evaluation", () => ({
  evaluateAnswer: (...args: unknown[]) => evaluateAnswerMock(...args),
}));

describe("POST /api/generate", () => {
  beforeEach(() => {
    currentJar = makeFakeJar();
    generateAnswerMock.mockReset();
    evaluateAnswerMock.mockReset();
  });

  it("rejects when the prompt hasn't been composed yet", async () => {
    const { POST } = await import("@/app/api/generate/route");
    const res = await POST();
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toMatch(/compose the prompt/i);
  });

  it("generates an answer and attaches a successful evaluation", async () => {
    const { updateSession, getSession, getOrCreateSessionId } = await import("@/lib/session");
    const sessionId = await getOrCreateSessionId();
    updateSession(sessionId, {
      question: "What is X?",
      composedPrompt: { system: "ctx", user: "What is X?" },
    });

    generateAnswerMock.mockResolvedValue("X is a thing.");
    evaluateAnswerMock.mockResolvedValue({
      correctness: { score: 90, justification: "good" },
      completeness: { score: 90, justification: "good" },
      faithfulness: { score: 90, justification: "good" },
      answerRelevance: { score: 90, justification: "good" },
      contextRelevance: { score: 90, justification: "good" },
    });

    const { POST } = await import("@/app/api/generate/route");
    const res = await POST();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.answer).toBe("X is a thing.");
    expect(json.evaluation.correctness.score).toBe(90);

    expect(getSession(sessionId).answer).toBe("X is a thing.");
  });

  it("still returns the answer when evaluation fails", async () => {
    const { updateSession, getOrCreateSessionId } = await import("@/lib/session");
    const sessionId = await getOrCreateSessionId();
    updateSession(sessionId, {
      question: "What is X?",
      composedPrompt: { system: "ctx", user: "What is X?" },
    });

    generateAnswerMock.mockResolvedValue("X is a thing.");
    evaluateAnswerMock.mockRejectedValue(new Error("bad judge response"));

    const { POST } = await import("@/app/api/generate/route");
    const res = await POST();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.answer).toBe("X is a thing.");
    expect(json.evaluation).toBeNull();
  });

  it("returns a 502 when the Gemini call itself fails", async () => {
    const { updateSession, getOrCreateSessionId } = await import("@/lib/session");
    const sessionId = await getOrCreateSessionId();
    updateSession(sessionId, {
      question: "What is X?",
      composedPrompt: { system: "ctx", user: "What is X?" },
    });

    generateAnswerMock.mockRejectedValue(new Error("GEMINI_API_KEY is not set."));

    const { POST } = await import("@/app/api/generate/route");
    const res = await POST();
    expect(res.status).toBe(502);
    const json = await res.json();
    expect(json.detail).toBe("GEMINI_API_KEY is not set.");
  });
});
