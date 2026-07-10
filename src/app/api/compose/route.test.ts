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

describe("POST /api/compose", () => {
  beforeEach(() => {
    currentJar = makeFakeJar();
  });

  it("rejects when there is no question or no retrieved chunks", async () => {
    const { POST } = await import("@/app/api/compose/route");
    const res = await POST();
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toMatch(/retrieve chunks/i);
  });

  it("composes a grounded prompt from the session's question and retrieved chunks", async () => {
    const { updateSession, getSession, getOrCreateSessionId } = await import("@/lib/session");
    const sessionId = await getOrCreateSessionId();
    updateSession(sessionId, {
      question: "What is X?",
      retrieved: [
        { id: "c0", index: 0, text: "X is a thing.", startOffset: 0, endOffset: 14, vector: [1], score: 0.9 },
      ],
    });

    const { POST } = await import("@/app/api/compose/route");
    const res = await POST();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.user).toBe("What is X?");
    expect(json.system).toContain("X is a thing.");

    const session = getSession(sessionId);
    expect(session.composedPrompt).toEqual(json);
  });

  it("clears any prior answer and evaluation when re-composing", async () => {
    const { updateSession, getSession, getOrCreateSessionId } = await import("@/lib/session");
    const sessionId = await getOrCreateSessionId();
    updateSession(sessionId, {
      question: "Q",
      retrieved: [{ id: "c0", index: 0, text: "ctx", startOffset: 0, endOffset: 3, vector: [1], score: 0.5 }],
      answer: "stale answer",
    });

    const { POST } = await import("@/app/api/compose/route");
    await POST();

    expect(getSession(sessionId).answer).toBeNull();
  });
});
