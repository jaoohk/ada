import { NextResponse } from "next/server";
import { readSession } from "@/lib/session";
import { rotateAgentToken } from "@/lib/store";

/** Gera um novo token de agente e invalida o anterior. */
export async function POST() {
  const session = await readSession();
  if (!session) return NextResponse.json({ error: "não autenticado" }, { status: 401 });

  const agentToken = await rotateAgentToken(session.uid);
  return NextResponse.json({ ok: true, agentToken });
}
