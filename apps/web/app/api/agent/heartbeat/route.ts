import { NextResponse, type NextRequest } from "next/server";
import { agentInfo, touchAgent } from "@/lib/store";

function tokenOf(req: NextRequest): string {
  const header = req.headers.get("authorization");
  return (header?.startsWith("Bearer ") ? header.slice(7) : req.nextUrl.searchParams.get("token")) ?? "";
}

export async function POST(req: NextRequest) {
  const token = tokenOf(req);
  const info = await agentInfo(token);
  if (!info) return NextResponse.json({ error: "token inválido" }, { status: 401 });

  await touchAgent(token, info.uid);
  return NextResponse.json({ ok: true });
}
