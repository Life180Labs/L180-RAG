import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_TOP_K } from "@/lib/constants";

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

describe("session", () => {
  beforeEach(() => {
    currentJar = makeFakeJar();
  });

  it("getOrCreateSessionId creates and persists a new session id in the cookie jar", async () => {
    const { getOrCreateSessionId } = await import("@/lib/session");
    const id = await getOrCreateSessionId();
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    expect(currentJar.get("rag_session_id")?.value).toBe(id);
  });

  it("getOrCreateSessionId reuses an existing cookie value", async () => {
    currentJar.set("rag_session_id", "existing-id");
    const { getOrCreateSessionId } = await import("@/lib/session");
    const id = await getOrCreateSessionId();
    expect(id).toBe("existing-id");
  });

  it("getSession returns a fresh default state for an unseen session id", async () => {
    const { getSession } = await import("@/lib/session");
    const state = getSession("fresh-session-1");
    expect(state.sourceText).toBeNull();
    expect(state.chunks).toEqual([]);
    expect(state.chunkingStrategy).toBe("fixed");
    expect(state.topK).toBe(DEFAULT_TOP_K);
  });

  it("getSession returns the same state object on repeated calls for the same id", async () => {
    const { getSession } = await import("@/lib/session");
    const first = getSession("stable-session");
    const second = getSession("stable-session");
    expect(second).toEqual(first);
  });

  it("updateSession merges a partial patch and bumps lastActiveAt", async () => {
    const { getSession, updateSession } = await import("@/lib/session");
    const before = getSession("patch-session");
    const updated = updateSession("patch-session", { sourceText: "hello world" });
    expect(updated.sourceText).toBe("hello world");
    expect(updated.lastActiveAt).toBeGreaterThanOrEqual(before.lastActiveAt);
  });

  it("resetSession replaces the session with a fresh default state", async () => {
    const { getSession, updateSession, resetSession } = await import("@/lib/session");
    updateSession("reset-session", { sourceText: "some text" });
    const reset = resetSession("reset-session");
    expect(reset.sourceText).toBeNull();
    expect(getSession("reset-session").sourceText).toBeNull();
  });
});
