import { NextResponse } from "next/server";
import { readSession } from "@/lib/session";
import { listManageableGuilds } from "@/lib/guild-access";
import { buildInviteUrl } from "@/lib/discord";
import { clientIp, rateLimit } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

/** Lista apenas guildas em que a sessão tem ADMINISTRATOR ou MANAGE_GUILD. */
export async function GET(req: Request) {
  const session = await readSession();
  if (!session) return NextResponse.json({ error: "não autenticado" }, { status: 401 });

  if (!rateLimit(`guilds:${clientIp(req)}:${session.uid}`, 60, 60_000)) {
    return NextResponse.json({ error: "muitas requisições" }, { status: 429 });
  }

  const guilds = await listManageableGuilds(session.uid);
  return NextResponse.json(
    {
      guilds: guilds.map((guild) => ({
        ...guild,
        inviteUrl: buildInviteUrl(guild.id),
      })),
      inviteUrl: buildInviteUrl(),
    },
    { headers: { "cache-control": "no-store" } },
  );
}
