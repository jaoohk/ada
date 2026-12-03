import "server-only";

const API = "https://discord.com/api/v10";

export const SCOPES = ["identify", "guilds"] as const;

export type DiscordUser = {
  id: string;
  username: string;
  global_name: string | null;
  avatar: string | null;
};

export type DiscordGuild = {
  id: string;
  name: string;
  icon: string | null;
  owner: boolean;
  permissions: string;
};

type TokenResponse = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  scope: string;
  token_type: string;
};

function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Variável de ambiente ausente: ${name}`);
  return value;
}

export function authorizeUrl(state: string, codeChallenge?: string): string {
  const params = new URLSearchParams({
    client_id: env("DISCORD_CLIENT_ID"),
    redirect_uri: env("DISCORD_REDIRECT_URI"),
    response_type: "code",
    scope: SCOPES.join(" "),
    state,
    prompt: "consent",
  });
  if (codeChallenge) {
    params.set("code_challenge", codeChallenge);
    params.set("code_challenge_method", "S256");
  }
  return `https://discord.com/oauth2/authorize?${params.toString()}`;
}

export async function exchangeCode(code: string, codeVerifier?: string): Promise<TokenResponse> {
  const params = new URLSearchParams({
    client_id: env("DISCORD_CLIENT_ID"),
    grant_type: "authorization_code",
    code,
    redirect_uri: env("DISCORD_REDIRECT_URI"),
  });

  const secret = process.env.DISCORD_CLIENT_SECRET;
  if (secret) {
    params.set("client_secret", secret);
  } else if (codeVerifier) {
    // Cliente público: PKCE em vez de client_secret.
    params.set("code_verifier", codeVerifier);
  }

  const res = await fetch(`${API}/oauth2/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: params,
  });

  if (!res.ok) {
    throw new Error(`Falha ao trocar o code (${res.status}): ${await res.text()}`);
  }
  return (await res.json()) as TokenResponse;
}

export async function refreshToken(refresh: string): Promise<TokenResponse> {
  const body = new URLSearchParams({
    client_id: env("DISCORD_CLIENT_ID"),
    client_secret: env("DISCORD_CLIENT_SECRET"),
    grant_type: "refresh_token",
    refresh_token: refresh,
  });

  const res = await fetch(`${API}/oauth2/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!res.ok) throw new Error(`Falha ao renovar token (${res.status})`);
  return (await res.json()) as TokenResponse;
}

async function authed<T>(path: string, accessToken: string): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    headers: { authorization: `Bearer ${accessToken}` },
    cache: "no-store",
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) throw new Error(`GET ${path} -> ${res.status}`);
  return (await res.json()) as T;
}

export const getMe = (accessToken: string) => authed<DiscordUser>("/users/@me", accessToken);
export const getGuilds = (accessToken: string) => authed<DiscordGuild[]>("/users/@me/guilds", accessToken);

export function avatarUrl(user: { id: string; avatar: string | null }, size = 128): string {
  if (!user.avatar) {
    const index = Number((BigInt(user.id) >> 22n) % 6n);
    return `https://cdn.discordapp.com/embed/avatars/${index}.png`;
  }
  const ext = user.avatar.startsWith("a_") ? "gif" : "png";
  return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${ext}?size=${size}`;
}

/**
 * Permissões mínimas do bot (sem Administrator).
 * ViewChannel, SendMessages, EmbedLinks, AttachFiles, ReadMessageHistory,
 * ManageChannels, ManageRoles, ManageMessages, KickMembers, BanMembers,
 * ModerateMembers, ViewAuditLog.
 */
export const BOT_PERMISSIONS: readonly bigint[] = [
  1024n, // ViewChannel
  2048n, // SendMessages
  16384n, // EmbedLinks
  32768n, // AttachFiles
  65536n, // ReadMessageHistory
  16n, // ManageChannels
  268435456n, // ManageRoles
  8192n, // ManageMessages
  2n, // KickMembers
  4n, // BanMembers
  1099511627776n, // ModerateMembers
  128n, // ViewAuditLog
];

export function permissionsValue(permissions: readonly bigint[] = BOT_PERMISSIONS): string {
  return permissions.reduce((acc, bit) => acc | bit, 0n).toString();
}

export function buildInviteUrl(guildId?: string): string {
  const clientId = process.env.DISCORD_CLIENT_ID ?? "";
  const params = new URLSearchParams({
    client_id: clientId,
    scope: "bot applications.commands",
    permissions: permissionsValue(),
  });
  if (guildId) {
    params.set("guild_id", guildId);
    params.set("disable_guild_select", "true");
  }
  return `https://discord.com/oauth2/authorize?${params.toString()}`;
}

/** ADMINISTRATOR (0x8) ou MANAGE_GUILD (0x20), como string de permissões do Discord. */
export function canManageGuild(permissions: string | null | undefined, owner = false): boolean {
  if (owner) return true;
  if (!permissions) return false;
  try {
    const value = BigInt(permissions);
    return (value & 0x8n) !== 0n || (value & 0x20n) !== 0n;
  } catch {
    return false;
  }
}

export function botInviteUrl(): string {
  return buildInviteUrl();
}
