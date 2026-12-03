import "server-only";
import { eq, inArray } from "drizzle-orm";
import { createDb, guilds as guildsTable } from "@ada/db";
import { canManageGuild, getGuilds, type DiscordGuild } from "./discord";
import { readSession, type Session } from "./session";
import { getValidAccessToken } from "./store";

export type ManageableGuild = {
  id: string;
  name: string;
  icon: string | null;
  owner: boolean;
  permissions: string;
  botInstalled: boolean;
};

function toManageable(guild: DiscordGuild, installed: Set<string>): ManageableGuild {
  return {
    id: guild.id,
    name: guild.name,
    icon: guild.icon,
    owner: guild.owner,
    permissions: guild.permissions,
    botInstalled: installed.has(guild.id),
  };
}

/** Guildas em que o usuário pode configurar algo (ADMINISTRATOR ou MANAGE_GUILD). */
export async function listManageableGuilds(userId: string): Promise<ManageableGuild[]> {
  const token = await getValidAccessToken(userId);
  if (!token) return [];

  let guilds: DiscordGuild[] = [];
  try {
    guilds = await getGuilds(token);
  } catch {
    return [];
  }

  const manageable = guilds.filter((guild) => canManageGuild(guild.permissions, guild.owner));
  if (manageable.length === 0) return [];

  let installed = new Set<string>();
  try {
    const rows = await createDb()
      .select({ id: guildsTable.id })
      .from(guildsTable)
      .where(
        inArray(
          guildsTable.id,
          manageable.map((guild) => guild.id),
        ),
      );
    installed = new Set(rows.map((row) => row.id));
  } catch {
    installed = new Set();
  }

  return manageable.map((guild) => toManageable(guild, installed));
}

export async function isBotInstalled(guildId: string): Promise<boolean> {
  try {
    const rows = await createDb()
      .select({ id: guildsTable.id })
      .from(guildsTable)
      .where(eq(guildsTable.id, guildId))
      .limit(1);
    return rows.length > 0;
  } catch {
    return false;
  }
}

export type GuildAccess =
  | { ok: true; session: Session; guild: ManageableGuild }
  | { ok: false; status: 401 | 403; error: string };

/** Revalida no servidor que a sessão pode gerenciar a guild. Nunca confie no id do cliente. */
export async function requireGuildAccess(guildId: string): Promise<GuildAccess> {
  if (!/^\d{17,20}$/.test(guildId)) {
    return { ok: false, status: 403, error: "guild id inválido" };
  }

  const session = await readSession();
  if (!session) return { ok: false, status: 401, error: "não autenticado" };

  let guilds: ManageableGuild[] = [];
  try {
    guilds = await listManageableGuilds(session.uid);
  } catch {
    guilds = [];
  }

  const guild = guilds.find((item) => item.id === guildId);
  if (!guild) {
    // segunda tentativa: cobre corrida de refresh do token entre requests
    await new Promise((resolve) => setTimeout(resolve, 400));
    try {
      const retry = await listManageableGuilds(session.uid);
      const found = retry.find((item) => item.id === guildId);
      if (found) return { ok: true, session, guild: found };
    } catch {
      /* mantém o 403 */
    }
    return { ok: false, status: 403, error: "sem permissão nesta guild" };
  }

  return { ok: true, session, guild };
}
