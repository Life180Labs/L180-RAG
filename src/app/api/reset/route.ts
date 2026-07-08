import { NextResponse } from "next/server";
import { getOrCreateSessionId, resetSession } from "@/lib/session";

export const runtime = "nodejs";

export async function POST() {
  const sessionId = await getOrCreateSessionId();
  resetSession(sessionId);
  return NextResponse.json({ ok: true });
}
