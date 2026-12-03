import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/* ------------------------------------------------------------------ */
/* Guilds e status do bot                                              */
/* ------------------------------------------------------------------ */

export const guilds = pgTable("guilds", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  icon: text("icon"),
  ownerId: text("owner_id"),
  memberCount: integer("member_count").default(0).notNull(),
  botAddedAt: timestamp("bot_added_at", { withTimezone: true }).defaultNow().notNull(),
  botRemovedAt: timestamp("bot_removed_at", { withTimezone: true }),
  configVersion: integer("config_version").default(1).notNull(),
});

export const botStatus = pgTable("bot_status", {
  id: text("id").primaryKey(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  guildCount: integer("guild_count").default(0).notNull(),
  latencyMs: integer("latency_ms"),
  uptimeSeconds: integer("uptime_seconds").default(0).notNull(),
  version: text("version"),
});

/* ------------------------------------------------------------------ */
/* Configuração por guild                                              */
/* ------------------------------------------------------------------ */

export const guildSettings = pgTable("guild_settings", {
  guildId: text("guild_id")
    .primaryKey()
    .references(() => guilds.id, { onDelete: "cascade" }),
  welcome: jsonb("welcome"),
  logs: jsonb("logs"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  configVersion: integer("config_version").default(1).notNull(),
});

export const moderationConfig = pgTable("moderation_config", {
  guildId: text("guild_id")
    .primaryKey()
    .references(() => guilds.id, { onDelete: "cascade" }),
  config: jsonb("config").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const modLogs = pgTable(
  "mod_logs",
  {
    id: serial("id").primaryKey(),
    guildId: text("guild_id").notNull(),
    kind: text("kind").notNull(),
    actorId: text("actor_id"),
    targetId: text("target_id"),
    payload: jsonb("payload").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("mod_logs_guild_idx").on(t.guildId, t.createdAt)],
);

/* ------------------------------------------------------------------ */
/* Estatísticas                                                        */
/* ------------------------------------------------------------------ */

export const dailyStats = pgTable(
  "daily_stats",
  {
    guildId: text("guild_id").notNull(),
    date: text("date").notNull(), // YYYY-MM-DD (UTC)
    channelId: text("channel_id").notNull().default(""),
    messages: integer("messages").default(0).notNull(),
    voiceSeconds: integer("voice_seconds").default(0).notNull(),
    joins: integer("joins").default(0).notNull(),
    leaves: integer("leaves").default(0).notNull(),
  },
  (t) => [primaryKey({ columns: [t.guildId, t.date, t.channelId] })],
);

export const memberActivity = pgTable(
  "member_activity",
  {
    guildId: text("guild_id").notNull(),
    userId: text("user_id").notNull(),
    messages: integer("messages").default(0).notNull(),
    voiceSeconds: integer("voice_seconds").default(0).notNull(),
    xp: bigint("xp", { mode: "number" }).default(0).notNull(),
    level: integer("level").default(0).notNull(),
    streakDays: integer("streak_days").default(0).notNull(),
    lastActiveAt: timestamp("last_active_at", { withTimezone: true }),
    lastXpAt: timestamp("last_xp_at", { withTimezone: true }),
    joinedAt: timestamp("joined_at", { withTimezone: true }),
  },
  (t) => [
    primaryKey({ columns: [t.guildId, t.userId] }),
    index("member_activity_guild_xp_idx").on(t.guildId, t.xp),
  ],
);

/* ------------------------------------------------------------------ */
/* Badges internos                                                     */
/* ------------------------------------------------------------------ */

export const badgeDefinitions = pgTable(
  "badge_definitions",
  {
    guildId: text("guild_id").notNull(),
    key: text("key").notNull(),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    icon: text("icon"),
    ruleType: text("rule_type").notNull(), // messages_total | voice_hours | level | streak_days | member_days | manual
    ruleValue: integer("rule_value").notNull().default(0),
    rewardRoleId: text("reward_role_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.guildId, t.key] })],
);

export const userBadges = pgTable(
  "user_badges",
  {
    guildId: text("guild_id").notNull(),
    userId: text("user_id").notNull(),
    badgeKey: text("badge_key").notNull(),
    earnedAt: timestamp("earned_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.guildId, t.userId, t.badgeKey] }),
    index("user_badges_guild_idx").on(t.guildId),
  ],
);

/* ------------------------------------------------------------------ */
/* Tickets                                                             */
/* ------------------------------------------------------------------ */

export const ticketPanels = pgTable("ticket_panels", {
  id: text("id").primaryKey(),
  guildId: text("guild_id").notNull(),
  channelId: text("channel_id").notNull(),
  messageId: text("message_id"),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  color: text("color"),
  categoryId: text("category_id"),
  staffRoleIds: jsonb("staff_role_ids").$type<string[]>().default([]).notNull(),
  logChannelId: text("log_channel_id"),
  form: jsonb("form").$type<{ label: string; placeholder?: string; required?: boolean }[]>().default([]).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const tickets = pgTable(
  "tickets",
  {
    id: serial("id").primaryKey(),
    guildId: text("guild_id").notNull(),
    number: integer("number").notNull(),
    panelId: text("panel_id"),
    status: text("status").default("open").notNull(), // open | claimed | closed
    priority: text("priority").default("medium").notNull(), // low | medium | high | urgent
    assigneeId: text("assignee_id"),
    openerId: text("opener_id").notNull(),
    channelId: text("channel_id"),
    answers: jsonb("answers").$type<Record<string, string>>().default({}).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("tickets_guild_number_idx").on(t.guildId, t.number),
    index("tickets_guild_status_idx").on(t.guildId, t.status),
  ],
);

export const ticketTranscripts = pgTable("ticket_transcripts", {
  id: serial("id").primaryKey(),
  ticketId: integer("ticket_id").notNull(),
  guildId: text("guild_id").notNull(),
  html: text("html").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/* ------------------------------------------------------------------ */
/* Contas, agente e presença                                           */
/* ------------------------------------------------------------------ */

export const accounts = pgTable(
  "accounts",
  {
    id: text("id").primaryKey(),
    ownerId: text("owner_id").notNull(),
    discordId: text("discord_id").notNull(),
    username: text("username").notNull(),
    avatar: text("avatar"),
    tokensEncrypted: text("tokens_encrypted").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("accounts_owner_discord_idx").on(t.ownerId, t.discordId)],
);

export const agentTokens = pgTable(
  "agent_tokens",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    tokenHash: text("token_hash").notNull(),
    label: text("label"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("agent_tokens_hash_idx").on(t.tokenHash)],
);

export const gameLibrary = pgTable("game_library", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  applicationId: text("application_id").notNull(),
  assets: jsonb("assets").$type<Record<string, string>>().default({}).notNull(),
  custom: boolean("custom").default(false).notNull(),
});

export const presenceConfig = pgTable("presence_config", {
  userId: text("user_id").primaryKey(),
  config: jsonb("config").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});
