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

describe("GET /api/session", () => {
  beforeEach(() => {
    currentJar = makeFakeJar();
  });

  it("creates a new session and returns its default state", async () => {
    const { GET } = await import("@/app/api/session/route");
    const res = await GET();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.sessionId).toMatch(/^[0-9a-f-]{36}$/);
    expect(json.state.chunks).toEqual([]);
    expect(json.state.chunkingStrategy).toBe("fixed");
  });

  it("returns the same session state across repeated calls with the same cookie", async () => {
    const { updateSession, getOrCreateSessionId } = await import("@/lib/session");
    const sessionId = await getOrCreateSessionId();
    updateSession(sessionId, { sourceText: "hello" });

    const { GET } = await import("@/app/api/session/route");
    const res = await GET();
    const json = await res.json();
    expect(json.sessionId).toBe(sessionId);
    expect(json.state.sourceText).toBe("hello");
  });
});
