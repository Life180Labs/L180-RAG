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
  return new NextRequest("http://localhost/api/retrieve", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "content-type": "application/json" },
  });
}

describe("POST /api/retrieve", () => {
  beforeEach(() => {
    currentJar = makeFakeJar();
  });

  it("rejects when no question has been asked yet", async () => {
    const { POST } = await import("@/app/api/retrieve/route");
    const res = await POST(postRequest({ topK: 3 }));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toMatch(/ask a question/i);
  });

  it("retrieves the top-k closest embedded chunks by cosine similarity", async () => {
    const { updateSession, getOrCreateSessionId } = await import("@/lib/session");
    const sessionId = await getOrCreateSessionId();
    updateSession(sessionId, {
      questionVector: [1, 0],
      embeddedChunks: [
        { id: "a", index: 0, text: "a", startOffset: 0, endOffset: 1, vector: [1, 0] },
        { id: "b", index: 1, text: "b", startOffset: 1, endOffset: 2, vector: [0, 1] },
        { id: "c", index: 2, text: "c", startOffset: 2, endOffset: 3, vector: [0.9, 0.1] },
      ],
    });

    const { POST } = await import("@/app/api/retrieve/route");
    const res = await POST(postRequest({ topK: 2 }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.retrieved.map((r: { id: string }) => r.id)).toEqual(["a", "c"]);
  });

  it("clamps topK to the configured min/max bounds", async () => {
    const { updateSession, getOrCreateSessionId } = await import("@/lib/session");
    const sessionId = await getOrCreateSessionId();
    updateSession(sessionId, {
      questionVector: [1, 0],
      embeddedChunks: [{ id: "a", index: 0, text: "a", startOffset: 0, endOffset: 1, vector: [1, 0] }],
    });

    const { POST } = await import("@/app/api/retrieve/route");
    const res = await POST(postRequest({ topK: 999 }));
    const json = await res.json();
    expect(json.retrieved).toHaveLength(1);
  });

  it("attaches parentText for matches that belong to a hierarchical parent", async () => {
    const { updateSession, getOrCreateSessionId } = await import("@/lib/session");
    const sessionId = await getOrCreateSessionId();
    updateSession(sessionId, {
      questionVector: [1, 0],
      parentChunks: [{ id: "p0", index: 0, text: "parent section text", startOffset: 0, endOffset: 20 }],
      embeddedChunks: [
        {
          id: "p0-c0",
          index: 0,
          text: "child",
          startOffset: 0,
          endOffset: 5,
          vector: [1, 0],
          parentId: "p0",
        },
      ],
    });

    const { POST } = await import("@/app/api/retrieve/route");
    const res = await POST(postRequest({ topK: 1 }));
    const json = await res.json();
    expect(json.retrieved[0].parentText).toBe("parent section text");
  });
});
