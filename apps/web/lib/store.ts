import "server-only";
import { randomBytes } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import type { DiscordGuild } from "./discord";

export type UserRow = {
  id: string;
  username: string;
  globalName: string | null;
  avatar: string | null;
  accessToken: string;
  refreshToken: string;
  tokenExpiresAt: number;
  scope: string;
  guilds: DiscordGuild[];
  createdAt: string;
};

export type Presence = {
  enabled: boolean;
  applicationId: string;
  gameName: string;
  type: number;
  customText: string;
  details: string;
  state: string;
  largeImage: string;
  largeText: string;
  smallImage: string;
  smallText: string;
  buttonLabel: string;
  buttonUrl: string;
  startedAt: string;
  updatedAt: string;
};

/* ------------------------------------------------------------------ */
/* Camada de armazenamento                                            */
/*                                                                    */
/* Postgres (Neon) quando DATABASE_URL existe — obrigatório na Vercel. */
/* Arquivo JSON local caso contrário, para rodar sem banco no dev.     */
/* ------------------------------------------------------------------ */

type Sql = ReturnType<typeof neon>;

let pg: Sql | null = null;
let schemaReady: Promise<void> | null = null;

function pgSql(): Sql {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL ausente");
  pg ??= neon(url);
  return pg;
}

function ensureSchema(): Promise<void> {
  schemaReady ??= (async () => {
    const sql = pgSql();
    await sql`create table if not exists app_kv (
      key text primary key,
      value jsonb not null,
      updated_at timestamptz not null default now()
    )`;
  })().catch((error) => {
    schemaReady = null;
    throw error;
  });
  return schemaReady;
}

async function pgGet<T>(key: string): Promise<T | null> {
  await ensureSchema();
  const rows = (await pgSql()`select value from app_kv where key = ${key} limit 1`) as unknown as Array<{ value: unknown }>;
  const value = rows[0]?.value;
  return value ? (value as T) : null;
}

async function pgSet(key: string, value: unknown): Promise<void> {
  await ensureSchema();
  await pgSql()`
    insert into app_kv (key, value, updated_at)
    values (${key}, ${JSON.stringify(value)}::jsonb, now())
    on conflict (key) do update set value = excluded.value, updated_at = now()`;
}

async function pgDel(key: string): Promise<void> {
  await ensureSchema();
  await pgSql()`delete from app_kv where key = ${key}`;
}

/* ---------------- backend de arquivo (dev) ---------------- */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const DB_FILE = path.join(process.cwd(), ".data", "db.json");
let fileCache: Record<string, unknown> | null = null;
let writeQueue: Promise<unknown> = Promise.resolve();

async function fileLoad(): Promise<Record<string, unknown>> {
  if (fileCache) return fileCache;
  try {
    fileCache = JSON.parse(await readFile(DB_FILE, "utf8")) as Record<string, unknown>;
  } catch {
    fileCache = {};
  }
  return fileCache;
}

async function fileSet(key: string, value: unknown): Promise<void> {
  const run = writeQueue.then(async () => {
    const db = await fileLoad();
    db[key] = value;
    await mkdir(path.dirname(DB_FILE), { recursive: true });
    await writeFile(DB_FILE, JSON.stringify(db, null, 2), "utf8");
  });
  writeQueue = run.catch(() => {});
  return run;
}

async function fileDel(key: string): Promise<void> {
  const run = writeQueue.then(async () => {
    const db = await fileLoad();
    delete db[key];
    await mkdir(path.dirname(DB_FILE), { recursive: true });
    await writeFile(DB_FILE, JSON.stringify(db, null, 2), "utf8");
  });
  writeQueue = run.catch(() => {});
  return run;
}

/* ---------------- API pública ---------------- */

const useDatabase = () => Boolean(process.env.DATABASE_URL);

export async function kvGet<T>(key: string): Promise<T | null> {
  if (useDatabase()) return pgGet<T>(key);
  const db = await fileLoad();
  return (db[key] as T) ?? null;
}

export async function kvSet(key: string, value: unknown): Promise<void> {
  if (useDatabase()) return pgSet(key, value);
  return fileSet(key, value);
}

export async function kvDel(key: string): Promise<void> {
  if (useDatabase()) return pgDel(key);
  return fileDel(key);
}

export async function getUser(id: string): Promise<UserRow | null> {
  return kvGet<UserRow>(`user:${id}`);
}export async function upsertUser(row: UserRow): Promise<void> {
  return kvSet(`user:${row.id}`, row);
}

export function defaultPresence(): Presence {
  return {
    enabled: false,
    applicationId: "",
    gameName: "",
    type: 0,
    customText: "",
    details: "Na dashboard",
    state: "configurando meu RPC",
    largeImage: "",
    largeText: "",
    smallImage: "",
    smallText: "",
    buttonLabel: "",
    buttonUrl: "",
    startedAt: "",
    updatedAt: new Date().toISOString(),
  };
}

export async function getPresence(userId: string): Promise<Presence> {
  const stored = await kvGet<Partial<Presence>>(`presence:${userId}`);
  return { ...defaultPresence(), ...(stored ?? {}) };
}

export async function savePresence(userId: string, presence: Presence): Promise<void> {
  return kvSet(`presence:${userId}`, presence);
}

/** Token estável que o agente local usa para puxar a presença. */
export async function agentTokenFor(userId: string): Promise<string> {
  const index = await kvGet<{ token: string }>(`agent-index:${userId}`);
  if (index?.token) return index.token;

  const token = randomBytes(24).toString("base64url");
  await Promise.all([kvSet(`agent-index:${userId}`, { token }), kvSet(`agent:${token}`, { uid: userId })]);
  return token;
}

/** Invalida o token atual e gera outro. O agente antigo para de funcionar. */
export async function rotateAgentToken(userId: string): Promise<string> {
  const index = await kvGet<{ token: string }>(`agent-index:${userId}`);
  if (index?.token) await kvDel(`agent:${index.token}`);

  const token = randomBytes(24).toString("base64url");
  await Promise.all([kvSet(`agent-index:${userId}`, { token }), kvSet(`agent:${token}`, { uid: userId })]);
  return token;
}

export async function userByAgentToken(token: string): Promise<string | null> {
  if (!token || token.length < 16) return null;
  return (await kvGet<{ uid: string }>(`agent:${token}`))?.uid ?? null;
}

/** Renovação serializada: evita que dois requests usem o mesmo refresh_token e um invalide o outro. */
let refreshInFlight: { userId: string; promise: Promise<string | null> } | null = null;

/** Garante access token válido, renovando com refresh_token quando necessário. */
export async function getValidAccessToken(userId: string): Promise<string | null> {
  const user = await getUser(userId);
  if (!user) return null;
  if (user.tokenExpiresAt - 60_000 > Date.now()) return user.accessToken;

  if (refreshInFlight?.userId === userId) return refreshInFlight.promise;

  const promise = (async () => {
    try {
      const { refreshToken } = await import("./discord");
      const fresh = await refreshToken(user.refreshToken);
      await upsertUser({
        ...user,
        accessToken: fresh.access_token,
        refreshToken: fresh.refresh_token,
        tokenExpiresAt: Date.now() + fresh.expires_in * 1000,
        scope: fresh.scope,
      });
      return fresh.access_token as string | null;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  refreshInFlight = { userId, promise };
  return promise;
}

/** Usado por /api/health: valida que o banco responde sem vazar detalhes. */
export async function healthCheck(): Promise<boolean> {
  if (!useDatabase()) return true;
  try {
    await ensureSchema();
    await pgSql()`select 1`;
    return true;
  } catch {
    return false;
  }
}

/* ---------------- settings, estatísticas, contas e agente ---------------- */

export type Settings = {
  platform: "desktop" | "web" | "mobile";
  keepPlatformConnected: boolean;
  activeAccountId: string | null;
};

export type Stats = { hours: number; games: number; updatedAt: string };

export type BadgeJob = {
  id: string;
  kind: "hours";
  hours: number;
  status: "queued" | "running" | "done" | "failed";
  createdAt: string;
  updatedAt: string;
  message?: string;
};

export const DEFAULT_SETTINGS: Settings = {
  platform: "desktop",
  keepPlatformConnected: true,
  activeAccountId: null,
};

export async function getSettings(userId: string): Promise<Settings> {
  return { ...DEFAULT_SETTINGS, ...((await kvGet<Settings>(`settings:${userId}`)) ?? {}) };
}

export async function saveSettings(userId: string, settings: Settings): Promise<void> {
  return kvSet(`settings:${userId}`, settings);
}

export async function getStats(userId: string): Promise<Stats> {
  return (
    (await kvGet<Stats>(`stats:${userId}`)) ?? {
      hours: 0,
      games: 0,
      updatedAt: new Date(0).toISOString(),
    }
  );
}

export async function saveStats(userId: string, stats: Stats): Promise<void> {
  return kvSet(`stats:${userId}`, stats);
}

export async function getBadgeJob(userId: string): Promise<BadgeJob | null> {
  return kvGet<BadgeJob>(`job:${userId}`);
}

export async function saveBadgeJob(userId: string, job: BadgeJob): Promise<void> {
  return kvSet(`job:${userId}`, job);
}

/** Contas vinculadas ao usuário logado (a própria + as adicionadas via "link"). */
export async function listAccountIds(userId: string): Promise<string[]> {
  const extra = (await kvGet<string[]>(`accounts:${userId}`)) ?? [];
  return [userId, ...extra.filter((id) => id !== userId)];
}

export async function linkAccount(ownerId: string, accountId: string): Promise<void> {
  if (ownerId === accountId) return;
  const current = (await kvGet<string[]>(`accounts:${ownerId}`)) ?? [];
  if (current.includes(accountId)) return;
  await kvSet(`accounts:${ownerId}`, [...current, accountId]);
}

export async function unlinkAccount(ownerId: string, accountId: string): Promise<void> {
  const current = (await kvGet<string[]>(`accounts:${ownerId}`)) ?? [];
  await kvSet(
    `accounts:${ownerId}`,
    current.filter((id) => id !== accountId),
  );
}

/** Marca o agente como visto agora (heartbeat do companion). */
export async function touchAgent(token: string, uid: string): Promise<void> {
  await kvSet(`agent:${token}`, { uid, lastSeen: new Date().toISOString() });
}

export async function agentInfo(token: string): Promise<{ uid: string; lastSeen: string | null } | null> {
  if (!token || token.length < 16) return null;
  return kvGet<{ uid: string; lastSeen: string | null }>(`agent:${token}`);
}
