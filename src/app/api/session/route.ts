import { NextResponse } from "next/server";
import { getOrCreateSessionId, getSession } from "@/lib/session";

export const runtime = "nodejs";

export async function GET() {
  const sessionId = await getOrCreateSessionId();
  const state = getSession(sessionId);
  return NextResponse.json({ sessionId, state });
}
