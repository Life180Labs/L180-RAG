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

describe("POST /api/store", () => {
  beforeEach(() => {
    currentJar = makeFakeJar();
  });

  it("rejects when there are no embedded chunks", async () => {
    const { POST } = await import("@/app/api/store/route");
    const res = await POST();
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toMatch(/create embeddings/i);
  });

  it("marks the session as persisted and reports the stored count and dims", async () => {
    const { updateSession, getSession, getOrCreateSessionId } = await import("@/lib/session");
    const sessionId = await getOrCreateSessionId();
    updateSession(sessionId, {
      embeddedChunks: [
        { id: "a", index: 0, text: "a", startOffset: 0, endOffset: 1, vector: [1, 2, 3] },
        { id: "b", index: 1, text: "b", startOffset: 1, endOffset: 2, vector: [4, 5, 6] },
      ],
    });

    const { POST } = await import("@/app/api/store/route");
    const res = await POST();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.storedCount).toBe(2);
    expect(json.dims).toBe(3);
    expect(json.persistedAt).toEqual(expect.any(Number));

    const session = getSession(sessionId);
    expect(session.persistedAt).toBe(json.persistedAt);
  });
});
