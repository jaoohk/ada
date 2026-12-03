import { NextResponse, type NextRequest } from "next/server";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { createDb, guildSettings, moderationConfig } from "@ada/db";
import { requireGuildAccess } from "@/lib/guild-access";

export const dynamic = "force-dynamic";

const punishment = z.enum(["delete", "warn", "timeout", "kick", "ban"]);

const spamSchema = z
  .object({
    enabled: z.boolean().default(true),
    maxMentions: z.number().int().min(0).max(50).default(5),
    messages: z.number().int().min(2).max(30).default(6),
    windowSeconds: z.number().int().min(2).max(60).default(5),
    duplicateLimit: z.number().int().min(0).max(10).default(3),
    action: punishment.default("timeout"),
    timeoutMinutes: z.number().int().min(1).max(1440).default(10),
    exemptRoleIds: z.array(z.string()).default([]),
    exemptChannelIds: z.array(z.string()).default([]),
  })
  .default({});

const raidSchema = z
  .object({
    enabled: z.boolean().default(true),
    windowSeconds: z.number().int().min(10).max(600).default(60),
    ban: z.number().int().min(1).max(50).default(3),
    kick: z.number().int().min(1).max(50).default(5),
    roleDelete: z.number().int().min(1).max(50).default(2),
    webhookCreate: z.number().int().min(1).max(50).default(3),
    botAdd: z.number().int().min(1).max(50).default(1),
    channelDelete: z.number().int().min(1).max(50).default(3),
    quarantineRoleId: z.string().nullable().default(null),
    logChannelId: z.string().nullable().default(null),
    whitelistRoleIds: z.array(z.string()).default([]),
  })
  .default({});

const ageGateSchema = z
  .object({
    enabled: z.boolean().default(false),
    minDays: z.number().int().min(0).max(365).default(7),
    action: z.enum(["quarantine", "timeout", "kick"]).default("timeout"),
    timeoutMinutes: z.number().int().min(1).max(10080).default(60),
  })
  .default({});

const configSchema = z.object({
  spam: spamSchema,
  raid: raidSchema,
  ageGate: ageGateSchema,
});

type Config = z.infer<typeof configSchema>;

const DEFAULTS: Config = configSchema.parse({});

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await requireGuildAccess(id);
  if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status });

  const db = createDb();
  const [moderation] = await db
    .select({ config: moderationConfig.config })
    .from(moderationConfig)
    .where(eq(moderationConfig.guildId, id))
    .limit(1);
  const [settings] = await db
    .select({ logs: guildSettings.logs, version: guildSettings.configVersion })
    .from(guildSettings)
    .where(eq(guildSettings.guildId, id))
    .limit(1);

  const parsed = configSchema.safeParse(moderation?.config ?? {});
  return NextResponse.json({
    config: parsed.success ? parsed.data : DEFAULTS,
    logs: settings?.logs ?? null,
    version: settings?.version ?? 0,
  });
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await requireGuildAccess(id);
  if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status });

  const body = (await req.json().catch(() => null)) as { config?: unknown; logChannelId?: string | null } | null;
  const parsed = configSchema.safeParse(body?.config ?? {});
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "configuração inválida" }, { status: 400 });
  }

  const db = createDb();
  const config = parsed.data;

  await db
    .insert(moderationConfig)
    .values({ guildId: id, config, updatedAt: new Date() })
    .onConflictDoUpdate({ target: moderationConfig.guildId, set: { config, updatedAt: new Date() } });

  const [current] = await db
    .select({ logs: guildSettings.logs })
    .from(guildSettings)
    .where(eq(guildSettings.guildId, id))
    .limit(1);

  const logs = {
    ...((current?.logs as Record<string, unknown> | null) ?? {}),
    moderation: body?.logChannelId ?? null,
  };

  await db
    .insert(guildSettings)
    .values({ guildId: id, logs, configVersion: 1 })
    .onConflictDoUpdate({
      target: guildSettings.guildId,
      set: {
        logs,
        configVersion: sql`${guildSettings.configVersion} + 1`,
        updatedAt: new Date(),
      },
    });

  return NextResponse.json({ ok: true, config });
}
