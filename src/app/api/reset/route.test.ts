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

describe("POST /api/reset", () => {
  beforeEach(() => {
    currentJar = makeFakeJar();
  });

  it("resets the session back to its default state", async () => {
    const { updateSession, getSession, getOrCreateSessionId } = await import("@/lib/session");
    const sessionId = await getOrCreateSessionId();
    updateSession(sessionId, { sourceText: "some document", answer: "an answer" });

    const { POST } = await import("@/app/api/reset/route");
    const res = await POST();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(true);

    const session = getSession(sessionId);
    expect(session.sourceText).toBeNull();
    expect(session.answer).toBeNull();
  });
});
