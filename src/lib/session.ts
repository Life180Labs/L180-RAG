import { cookies } from "next/headers";
import { randomUUID } from "crypto";
import { SessionState } from "@/lib/types";
import { DEFAULT_TOP_K } from "@/lib/constants";

const SESSION_COOKIE = "rag_session_id";

declare global {
  // eslint-disable-next-line no-var
  var __ragSessions: Map<string, SessionState> | undefined;
}

const sessions = globalThis.__ragSessions ?? new Map<string, SessionState>();
globalThis.__ragSessions = sessions;

function defaultSessionState(): SessionState {
  const now = Date.now();
  return {
    createdAt: now,
    lastActiveAt: now,
    sourceText: null,
    chunkingStrategy: "fixed",
    chunkingParams: null,
    chunks: [],
    parentChunks: [],
    embeddedChunks: [],
    topTerms: {},
    persistedAt: null,
    question: null,
    questionVector: null,
    dynamicRefinement: null,
    topK: DEFAULT_TOP_K,
    retrieved: [],
    composedPrompt: null,
    answer: null,
    evaluation: null,
  };
}

export async function getOrCreateSessionId(): Promise<string> {
  const jar = await cookies();
  let sessionId = jar.get(SESSION_COOKIE)?.value;
  if (!sessionId) {
    sessionId = randomUUID();
    jar.set(SESSION_COOKIE, sessionId, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: process.env.NODE_ENV === "production",
    });
  }
  return sessionId;
}

export function getSession(sessionId: string): SessionState {
  let state = sessions.get(sessionId);
  if (!state) {
    state = defaultSessionState();
    sessions.set(sessionId, state);
  }
  return state;
}

export function updateSession(
  sessionId: string,
  patch: Partial<SessionState>
): SessionState {
  const current = getSession(sessionId);
  const next = { ...current, ...patch, lastActiveAt: Date.now() };
  sessions.set(sessionId, next);
  return next;
}

export function resetSession(sessionId: string): SessionState {
  const fresh = defaultSessionState();
  sessions.set(sessionId, fresh);
  return fresh;
}
