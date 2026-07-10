import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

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
  embedText: vi.fn(async () => [1, 0]),
  embedTexts: vi.fn(async (texts: string[]) => texts.map(() => [1, 0])),
}));

function postRequest(body: unknown) {
  return new NextRequest("http://localhost/api/query", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "content-type": "application/json" },
  });
}

describe("POST /api/query", () => {
  beforeEach(() => {
    currentJar = makeFakeJar();
  });

  it("rejects when chunks haven't been saved to the vector store yet", async () => {
    const { POST } = await import("@/app/api/query/route");
    const res = await POST(postRequest({ question: "What is X?" }));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toMatch(/save chunks/i);
  });

  it("rejects an empty question", async () => {
    const { updateSession, getOrCreateSessionId } = await import("@/lib/session");
    const sessionId = await getOrCreateSessionId();
    updateSession(sessionId, { persistedAt: Date.now() });

    const { POST } = await import("@/app/api/query/route");
    const res = await POST(postRequest({ question: "   " }));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toMatch(/enter a question/i);
  });

  it("embeds the question and stores it on the session", async () => {
    const { updateSession, getSession, getOrCreateSessionId } = await import("@/lib/session");
    const sessionId = await getOrCreateSessionId();
    updateSession(sessionId, { persistedAt: Date.now(), chunkingStrategy: "fixed" });

    const { POST } = await import("@/app/api/query/route");
    const res = await POST(postRequest({ question: "What is X?" }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.question).toBe("What is X?");
    expect(json.dynamicRefinement).toBeNull();

    const session = getSession(sessionId);
    expect(session.questionVector).toEqual([1, 0]);
  });

  it("does not attempt dynamic refinement for non-dynamic strategies", async () => {
    const { updateSession, getOrCreateSessionId } = await import("@/lib/session");
    const sessionId = await getOrCreateSessionId();
    updateSession(sessionId, {
      persistedAt: Date.now(),
      chunkingStrategy: "fixed",
      chunkingParams: { chunkSize: 50, overlap: 5 },
    });

    const { POST } = await import("@/app/api/query/route");
    const res = await POST(postRequest({ question: "What is X?" }));
    const json = await res.json();
    expect(json.dynamicRefinement).toBeNull();
  });
});
