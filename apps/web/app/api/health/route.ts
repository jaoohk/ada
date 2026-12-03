import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { neon } from "@neondatabase/serverless";
import { createDb, botStatus } from "@ada/db";

export const dynamic = "force-dynamic";

const BOT_STALE_MS = 90_000;

async function checkDb(): Promise<boolean> {
  const url = process.env.DATABASE_URL;
  if (!url) return false;
  try {
    const sql = neon(url);
    await sql`select 1`;
    return true;
  } catch {
    return false;
  }
}

async function checkBot(): Promise<{ online: boolean; lastSeen: string | null; guilds: number; version: string | null }> {
  try {
    const [row] = await createDb().select().from(botStatus).where(eq(botStatus.id, "singleton")).limit(1);
    if (!row) return { online: false, lastSeen: null, guilds: 0, version: null };
    const online = Date.now() - new Date(row.updatedAt).getTime() < BOT_STALE_MS;
    return {
      online,
      lastSeen: new Date(row.updatedAt).toISOString(),
      guilds: row.guildCount,
      version: row.version,
    };
  } catch {
    return { online: false, lastSeen: null, guilds: 0, version: null };
  }
}

export async function GET() {
  const started = Date.now();
  const g = globalThis as { __adaStartedAt?: number };
  g.__adaStartedAt ??= started;
  const [db, bot] = await Promise.all([checkDb(), checkBot()]);
  const healthy = db && bot.online;

  return NextResponse.json(
    {
      ok: healthy,
      db: db ? "up" : "down",
      bot: bot.online ? "up" : "down",
      botLastSeen: bot.lastSeen,
      botGuilds: bot.guilds,
      botVersion: bot.version,
      uptime: Math.round((Date.now() - g.__adaStartedAt) / 1000),
      latencyMs: Date.now() - started,
    },
    { status: healthy ? 200 : 503, headers: { "cache-control": "no-store" } },
  );
}
