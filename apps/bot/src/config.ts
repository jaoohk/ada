import { eq } from "drizzle-orm";
import { createDb, guildSettings, moderationConfig } from "@ada/db";
import { z } from "zod";

export const punishment = z.enum(["delete", "warn", "timeout", "kick", "ban"]);

export const moderationSchema = z.object({
  spam: z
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
    .default({}),
  raid: z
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
    .default({}),
  ageGate: z
    .object({
      enabled: z.boolean().default(false),
      minDays: z.number().int().min(0).max(365).default(7),
      action: z.enum(["quarantine", "timeout", "kick"]).default("timeout"),
      timeoutMinutes: z.number().int().min(1).max(10080).default(60),
    })
    .default({}),
});

export type ModerationConfig = z.infer<typeof moderationSchema>;

export const welcomeSchema = z
  .object({
    enabled: z.boolean().default(false),
    channelId: z.string().nullable().default(null),
    message: z.string().max(1800).default("Bem-vindo(a) {user} ao {server}! Agora somos {memberCount}."),
    embed: z.boolean().default(true),
    dm: z.boolean().default(false),
    autoRoleId: z.string().nullable().default(null),
  })
  .default({});

export const logsSchema = z
  .object({
    memberJoin: z.string().nullable().default(null),
    memberLeave: z.string().nullable().default(null),
    messageDelete: z.string().nullable().default(null),
    messageEdit: z.string().nullable().default(null),
    moderation: z.string().nullable().default(null),
    tickets: z.string().nullable().default(null),
  })
  .default({});

export type WelcomeConfig = z.infer<typeof welcomeSchema>;
export type LogsConfig = z.infer<typeof logsSchema>;

export type GuildConfig = {
  guildId: string;
  version: number;
  moderation: ModerationConfig;
  welcome: WelcomeConfig;
  logs: LogsConfig;
};

const cache = new Map<string, GuildConfig>();

export const DEFAULT_MODERATION: ModerationConfig = moderationSchema.parse({});
export const DEFAULT_WELCOME: WelcomeConfig = welcomeSchema.parse({});
export const DEFAULT_LOGS: LogsConfig = logsSchema.parse({});

function safeParse<T>(schema: z.ZodType<T, z.ZodTypeDef, unknown>, value: unknown, fallback: T): T {
  const parsed = schema.safeParse(value ?? {});
  return parsed.success ? parsed.data : fallback;
}

export async function loadGuildConfig(guildId: string): Promise<GuildConfig> {
  const db = createDb();
  let version = 0;
  let rawSettings: Record<string, unknown> | null = null;
  let rawModeration: unknown = null;

  try {
    const [settings] = await db
      .select({ welcome: guildSettings.welcome, logs: guildSettings.logs, version: guildSettings.configVersion })
      .from(guildSettings)
      .where(eq(guildSettings.guildId, guildId))
      .limit(1);
    if (settings) {
      version = settings.version;
      rawSettings = { welcome: settings.welcome, logs: settings.logs };
    }
  } catch {
    /* tabela ainda não criada: usa defaults */
  }

  try {
    const [moderation] = await db
      .select({ config: moderationConfig.config })
      .from(moderationConfig)
      .where(eq(moderationConfig.guildId, guildId))
      .limit(1);
    rawModeration = moderation?.config ?? null;
  } catch {
    rawModeration = null;
  }

  const config: GuildConfig = {
    guildId,
    version,
    moderation: safeParse(moderationSchema, rawModeration, DEFAULT_MODERATION),
    welcome: safeParse(welcomeSchema, rawSettings?.welcome, DEFAULT_WELCOME),
    logs: safeParse(logsSchema, rawSettings?.logs, DEFAULT_LOGS),
  };

  cache.set(guildId, config);
  return config;
}

export function cachedConfig(guildId: string): GuildConfig | undefined {
  return cache.get(guildId);
}

export async function getConfig(guildId: string): Promise<GuildConfig> {
  return cache.get(guildId) ?? loadGuildConfig(guildId);
}
