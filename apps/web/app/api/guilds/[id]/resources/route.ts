import { NextResponse } from "next/server";
import { requireGuildAccess } from "@/lib/guild-access";

export const dynamic = "force-dynamic";

const API = "https://discord.com/api/v10";

type ApiChannel = { id: string; name: string; type: number; parent_id?: string | null; position: number };
type ApiRole = { id: string; name: string; color: number; position: number; managed: boolean };

async function botGet<T>(path: string): Promise<T> {
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token) throw new Error("DISCORD_BOT_TOKEN ausente");
  const res = await fetch(`${API}${path}`, {
    headers: { authorization: `Bot ${token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) throw new Error(`GET ${path} -> ${res.status}`);
  return (await res.json()) as T;
}

/** Canais e cargos reais do servidor (via bot), para os seletores do painel. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await requireGuildAccess(id);
  if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status });

  try {
    const [channels, roles] = await Promise.all([
      botGet<ApiChannel[]>(`/guilds/${id}/channels`),
      botGet<ApiRole[]>(`/guilds/${id}/roles`),
    ]);

    const allowed = new Set([0, 4, 5, 15]); // texto, categoria, anúncios, fórum
    return NextResponse.json(
      {
        channels: channels
          .filter((channel) => allowed.has(channel.type))
          .sort((a, b) => a.position - b.position)
          .map((channel) => ({
            id: channel.id,
            name: channel.name,
            type: channel.type,
            parentId: channel.parent_id ?? null,
          })),
        roles: roles
          .filter((role) => role.id !== id)
          .sort((a, b) => b.position - a.position)
          .map((role) => ({
            id: role.id,
            name: role.name,
            color: role.color,
            managed: role.managed,
          })),
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "falha ao consultar o Discord" },
      { status: 503 },
    );
  }
}
