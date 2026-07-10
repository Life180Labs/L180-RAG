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

vi.mock("@/lib/embedding", () => ({
  embedTexts: vi.fn(async (texts: string[]) => texts.map(() => [0.1, 0.2, 0.3])),
}));

describe("POST /api/embed", () => {
  beforeEach(() => {
    currentJar = makeFakeJar();
  });

  it("rejects when there are no chunks to embed", async () => {
    const { POST } = await import("@/app/api/embed/route");
    const res = await POST();
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toMatch(/chunk the document/i);
  });

  it("embeds every chunk and attaches top terms", async () => {
    const { updateSession, getOrCreateSessionId } = await import("@/lib/session");
    const sessionId = await getOrCreateSessionId();
    updateSession(sessionId, {
      chunks: [
        { id: "c0", index: 0, text: "apple apple banana", startOffset: 0, endOffset: 10 },
        { id: "c1", index: 1, text: "cherry cherry", startOffset: 10, endOffset: 20 },
      ],
    });

    const { POST } = await import("@/app/api/embed/route");
    const res = await POST();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.embeddedChunks).toHaveLength(2);
    expect(json.embeddedChunks[0].vector).toEqual([0.1, 0.2, 0.3]);
    expect(json.dims).toBe(3);
    expect(json.topTerms.c0[0][0]).toBe("apple");
  });

  it("clears downstream session state on re-embedding", async () => {
    const { updateSession, getSession, getOrCreateSessionId } = await import("@/lib/session");
    const sessionId = await getOrCreateSessionId();
    updateSession(sessionId, {
      chunks: [{ id: "c0", index: 0, text: "hello world", startOffset: 0, endOffset: 10 }],
      answer: "stale",
      retrieved: [{ id: "c0", index: 0, text: "x", startOffset: 0, endOffset: 1, vector: [1], score: 1 }],
    });

    const { POST } = await import("@/app/api/embed/route");
    await POST();

    const session = getSession(sessionId);
    expect(session.answer).toBeNull();
    expect(session.retrieved).toEqual([]);
  });
});
