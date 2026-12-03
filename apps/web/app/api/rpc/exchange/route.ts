import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/session";

export const dynamic = "force-dynamic";

/**
 * Troca o código do AUTHORIZE (RPC local) por um access token.
 * O token tem escopo só de atividade (rpc.activities.write) e volta para o
 * navegador, que faz o AUTHENTICATE no socket local do Discord.
 */
export async function POST(req: NextRequest) {
  const session = await readSession();
  if (!session) return NextResponse.json({ error: "não autenticado" }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as { code?: string };
  if (!body.code) return NextResponse.json({ error: "code ausente" }, { status: 400 });

  const clientId = process.env.DISCORD_RPC_CLIENT_ID ?? process.env.DISCORD_CLIENT_ID ?? "";
  const clientSecret = process.env.DISCORD_RPC_CLIENT_SECRET ?? process.env.DISCORD_CLIENT_SECRET ?? "";
  if (!clientId || !clientSecret) {
    return NextResponse.json(
      { error: "DISCORD_CLIENT_ID/DISCORD_CLIENT_SECRET não configurados" },
      { status: 500 },
    );
  }

  const res = await fetch("https://discord.com/api/oauth2/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "authorization_code",
      code: body.code,
    }),
  });

  const data = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    expires_in?: number;
    error?: string;
    error_description?: string;
  };

  if (!res.ok || !data.access_token) {
    return NextResponse.json(
      { error: data.error_description ?? data.error ?? "não consegui trocar o código" },
      { status: 400 },
    );
  }

  return NextResponse.json({
    accessToken: data.access_token,
    expiresIn: data.expires_in ?? 604800,
  });
}
