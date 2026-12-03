import { NextResponse, type NextRequest } from "next/server";
import { getPresence, userByAgentToken } from "@/lib/store";
import { rateLimit } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

/** Endpoint público consumido pelo agente local (polling). */
export async function GET(req: NextRequest) {
  const header = req.headers.get("authorization");
  const token = (header?.startsWith("Bearer ") ? header.slice(7) : req.nextUrl.searchParams.get("token")) ?? "";

  if (!rateLimit(`agent:${token}`, 30, 60_000)) {
    return NextResponse.json({ error: "rate limited" }, { status: 429 });
  }

  const userId = await userByAgentToken(token);
  if (!userId) return NextResponse.json({ error: "token inválido" }, { status: 401 });

  const presence = await getPresence(userId);
  return NextResponse.json(
    { presence },
    { headers: { "cache-control": "no-store" } },
  );
}
