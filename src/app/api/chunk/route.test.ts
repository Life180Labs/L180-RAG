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

function postRequest(body: unknown) {
  return new NextRequest("http://localhost/api/chunk", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "content-type": "application/json" },
  });
}

describe("POST /api/chunk", () => {
  beforeEach(() => {
    currentJar = makeFakeJar();
  });

  it("rejects text shorter than the minimum length", async () => {
    const { POST } = await import("@/app/api/chunk/route");
    const res = await POST(postRequest({ text: "short", strategy: "fixed", chunkSize: 50, overlap: 5 }));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toMatch(/at least/i);
  });

  it("rejects an invalid overlap for the fixed strategy", async () => {
    const { POST } = await import("@/app/api/chunk/route");
    const res = await POST(
      postRequest({ text: "a".repeat(100), strategy: "fixed", chunkSize: 50, overlap: 50 })
    );
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toMatch(/overlap/i);
  });

  it("rejects hierarchical params where child chunk size is not smaller than parent", async () => {
    const { POST } = await import("@/app/api/chunk/route");
    const res = await POST(
      postRequest({
        text: "a".repeat(100),
        strategy: "hierarchical",
        parentChunkSize: 100,
        childChunkSize: 100,
        childOverlap: 10,
      })
    );
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toMatch(/smaller than the parent/i);
  });

  it("chunks valid text with the fixed strategy and persists it to the session", async () => {
    const { POST } = await import("@/app/api/chunk/route");
    const { getSession } = await import("@/lib/session");
    const text = "a".repeat(120);
    const res = await POST(postRequest({ text, strategy: "fixed", chunkSize: 50, overlap: 5 }));

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.chunks.length).toBeGreaterThan(1);

    const sessionId = currentJar.get("rag_session_id")!.value;
    const session = getSession(sessionId);
    expect(session.sourceText).toBe(text);
    expect(session.chunkingStrategy).toBe("fixed");
    expect(session.chunks).toEqual(json.chunks);
  });

  it("falls back to the fixed strategy for an unknown strategy name", async () => {
    const { POST } = await import("@/app/api/chunk/route");
    const res = await POST(
      postRequest({ text: "a".repeat(100), strategy: "not-a-real-strategy", chunkSize: 50, overlap: 5 })
    );
    expect(res.status).toBe(200);
  });

  it("re-chunking clears downstream session state", async () => {
    const { POST } = await import("@/app/api/chunk/route");
    const { getSession, updateSession, getOrCreateSessionId } = await import("@/lib/session");
    const sessionId = await getOrCreateSessionId();
    updateSession(sessionId, { answer: "stale answer", persistedAt: 123 });

    await POST(postRequest({ text: "a".repeat(100), strategy: "fixed", chunkSize: 50, overlap: 5 }));

    const session = getSession(sessionId);
    expect(session.answer).toBeNull();
    expect(session.persistedAt).toBeNull();
  });
});
