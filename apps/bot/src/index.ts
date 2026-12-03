import "dotenv/config";
import {
  ActivityType,
  AuditLogEvent,
  Client,
  GatewayIntentBits,
  Partials,
  type GuildMember,
  type Message,
} from "discord.js";
import { eq, sql } from "drizzle-orm";
import { botStatus, createDb, guilds, guildSettings } from "@ada/db";
import { getConfig, loadGuildConfig } from "./config.js";
import { SlidingWindow } from "./window.js";
import {
  handleAgeGate,
  handleLeave,
  handleSpam,
  handleWelcome,
  raidKind,
  recordModeration,
  respondRaid,
} from "./moderation.js";
import { countJoin, countLeave, countMessage, countVoice, flushStats } from "./stats.js";

const TOKEN = process.env.DISCORD_BOT_TOKEN;
const VERSION = process.env.BOT_VERSION ?? "0.2.0";

if (!TOKEN) {
  console.error("[bot] DISCORD_BOT_TOKEN ausente");
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildModeration,
  ],
  partials: [Partials.Channel, Partials.Message],
});

const startedAt = Date.now();
const voiceSessions = new Map<string, number>();
const raidWindows = new Map<string, { window: SlidingWindow; seconds: number }>();

function raidWindow(guildId: string, kind: string, seconds: number, limit: number): SlidingWindow {
  const key = `${guildId}:${kind}`;
  const entry = raidWindows.get(key);
  if (entry && entry.seconds === seconds) return entry.window;
  const window = new SlidingWindow(seconds * 1000, limit);
  raidWindows.set(key, { window, seconds });
  return window;
}

async function heartbeat(): Promise<void> {
  try {
    await createDb()
      .insert(botStatus)
      .values({
        id: "singleton",
        updatedAt: new Date(),
        guildCount: client.guilds.cache.size,
        latencyMs: Math.round(client.ws.ping),
        uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
        version: VERSION,
      })
      .onConflictDoUpdate({
        target: botStatus.id,
        set: {
          updatedAt: new Date(),
          guildCount: client.guilds.cache.size,
          latencyMs: Math.round(client.ws.ping),
          uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
          version: VERSION,
        },
      });
  } catch (error) {
    console.warn("[bot] heartbeat falhou:", (error as Error).message);
  }
}

/** Recarrega configs cujo config_version mudou (painel → bot em até 10s). */
async function refreshConfigs(): Promise<void> {
  try {
    const rows = await createDb()
      .select({ guildId: guildSettings.guildId, version: guildSettings.configVersion })
      .from(guildSettings);

    for (const row of rows) {
      const cached = await getConfig(row.guildId).catch(() => null);
      if (!cached || cached.version !== row.version) {
        await loadGuildConfig(row.guildId).catch(() => {});
      }
    }
  } catch {
    /* sem tabela ainda */
  }
}

client.once("clientReady", async () => {
  console.log(`[bot] online como ${client.user?.tag} (${client.guilds.cache.size} guilds)`);
  client.user?.setPresence({ activities: [{ name: "ada-hq.vercel.app", type: ActivityType.Watching }] });

  for (const guild of client.guilds.cache.values()) {
    await loadGuildConfig(guild.id).catch(() => {});
  }

  await heartbeat();
  setInterval(heartbeat, 30_000);
  setInterval(() => void refreshConfigs(), 10_000);
  setInterval(() => void flushStats().catch(() => {}), 20_000);
  setInterval(() => raidWindows.forEach((entry) => entry.window.prune()), 60_000);
});

client.on("guildCreate", async (guild) => {
  console.log(`[bot] entrou em ${guild.name} (${guild.id})`);
  try {
    await createDb()
      .insert(guilds)
      .values({
        id: guild.id,
        name: guild.name,
        icon: guild.icon,
        ownerId: guild.ownerId,
        memberCount: guild.memberCount,
      })
      .onConflictDoUpdate({
        target: guilds.id,
        set: { name: guild.name, icon: guild.icon, ownerId: guild.ownerId, memberCount: guild.memberCount, botRemovedAt: null },
      });
  } catch (error) {
    console.warn("[bot] guildCreate:", (error as Error).message);
  }
  await loadGuildConfig(guild.id).catch(() => {});
});

client.on("guildDelete", async (guild) => {
  console.log(`[bot] saiu de ${guild.name} (${guild.id})`);
  try {
    await createDb().update(guilds).set({ botRemovedAt: new Date() }).where(eq(guilds.id, guild.id));
  } catch {
    /* ignore */
  }
});

client.on("messageCreate", async (message: Message) => {
  if (!message.inGuild() || message.author.bot) return;
  const cfg = await getConfig(message.guildId).catch(() => null);
  if (!cfg) return;

  const punished = await handleSpam(message, cfg).catch(() => false);
  if (punished) return;

  countMessage(message.guildId, message.channelId, message.author.id);
});

client.on("guildMemberAdd", async (member: GuildMember) => {
  const cfg = await getConfig(member.guild.id).catch(() => null);
  if (!cfg) return;

  countJoin(member.guild.id);
  await handleAgeGate(member, cfg).catch(() => {});
  await handleWelcome(member, cfg).catch(() => {});
});

client.on("guildMemberRemove", async (member) => {
  const cfg = await getConfig(member.guild.id).catch(() => null);
  if (!cfg) return;

  countLeave(member.guild.id);
  await handleLeave(member, cfg).catch(() => {});
});

client.on("voiceStateUpdate", async (before, after) => {
  const guildId = after.guild.id;
  const userId = after.id;
  const key = `${guildId}:${userId}`;

  const wasInVoice = Boolean(before.channelId);
  const isInVoice = Boolean(after.channelId);

  if (!wasInVoice && isInVoice) {
    voiceSessions.set(key, Date.now());
    return;
  }

  if (wasInVoice && (!isInVoice || before.channelId !== after.channelId)) {
    const joinedAt = voiceSessions.get(key);
    voiceSessions.delete(key);
    if (joinedAt) countVoice(guildId, userId, Math.round((Date.now() - joinedAt) / 1000));
    if (isInVoice) voiceSessions.set(key, Date.now());
  }
});

client.on("guildAuditLogEntryCreate", async (entry, guild) => {
  const kind = raidKind(entry.action);
  if (!kind) return;

  const cfg = await getConfig(guild.id).catch(() => null);
  if (!cfg || !cfg.moderation.raid.enabled) return;

  const executorId = entry.executorId;
  if (!executorId || executorId === client.user?.id || executorId === guild.ownerId) return;

  const raid = cfg.moderation.raid;
  const limit = Number(raid[kind] ?? 0);
  if (!limit) return;

  const window = raidWindow(guild.id, kind, raid.windowSeconds, limit);
  const count = window.add(`${guild.id}:${executorId}`);

  if (count > limit) {
    window.reset(`${guild.id}:${executorId}`);
    await respondRaid(guild, executorId, kind, count, cfg).catch(() => {});
    await recordModeration(guild.id, "raid_trigger", { kind, count }, executorId).catch(() => {});
  }
});

client.on("error", (error) => console.error("[bot] erro:", error.message));

async function shutdown(signal: string): Promise<void> {
  console.log(`[bot] ${signal}, fechando…`);
  await flushStats().catch(() => {});
  try {
    await createDb()
      .insert(botStatus)
      .values({ id: "singleton", updatedAt: new Date(0), guildCount: 0, uptimeSeconds: 0, version: VERSION })
      .onConflictDoUpdate({ target: botStatus.id, set: { updatedAt: new Date(0), guildCount: 0 } });
  } catch {
    /* ignore */
  }
  client.destroy();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

void client.login(TOKEN);

// mantém o import usado quando o handler de audit não roda (evita lint)
void AuditLogEvent;
void sql;
