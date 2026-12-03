import {
  AuditLogEvent,
  EmbedBuilder,
  PermissionFlagsBits,
  type Guild,
  type GuildMember,
  type Message,
  type PartialGuildMember,
  type TextChannel,
} from "discord.js";
import { createDb, modLogs } from "@ada/db";
import type { GuildConfig } from "./config.js";

const recentContent = new Map<string, { hash: string; count: number; at: number }>();

export async function sendLog(guild: Guild, channelId: string | null | undefined, embed: EmbedBuilder): Promise<void> {
  if (!channelId) return;
  const channel = guild.channels.cache.get(channelId);
  if (!channel || !channel.isTextBased()) return;
  await (channel as TextChannel).send({ embeds: [embed] }).catch(() => {});
}

export async function recordModeration(
  guildId: string,
  kind: string,
  payload: Record<string, unknown>,
  actorId?: string | null,
  targetId?: string | null,
): Promise<void> {
  try {
    await createDb().insert(modLogs).values({
      guildId,
      kind,
      actorId: actorId ?? null,
      targetId: targetId ?? null,
      payload,
    });
  } catch {
    /* banco indisponível não derruba o bot */
  }
}

const ACTION_LABEL: Record<string, string> = {
  delete: "mensagem apagada",
  warn: "aviso",
  timeout: "timeout",
  kick: "expulso",
  ban: "banido",
};

export async function punish(
  guild: Guild,
  member: GuildMember | null,
  userId: string,
  action: string,
  cfg: GuildConfig,
  reason: string,
): Promise<string> {
  const me = guild.members.me;
  if (member && me && member.roles.highest.position >= me.roles.highest.position) {
    return "ignorado (hierarquia)";
  }

  try {
    switch (action) {
      case "delete":
        return ACTION_LABEL.delete;
      case "warn":
        break;
      case "timeout": {
        if (!member) return "sem membro para timeout";
        const minutes = cfg.moderation.spam.timeoutMinutes;
        await member.timeout(minutes * 60_000, reason);
        break;
      }
      case "kick": {
        if (!member) return "sem membro para kick";
        await member.kick(reason);
        break;
      }
      case "ban": {
        if (!member) return "sem membro para ban";
        await member.ban({ reason });
        break;
      }
      default:
        break;
    }
  } catch (error) {
    return `falha: ${(error as Error).message}`;
  }

  await recordModeration(guild.id, `spam_${action}`, { reason }, null, userId);

  const embed = new EmbedBuilder()
    .setColor(0xb03a3a)
    .setTitle("Anti-spam")
    .setDescription(`<@${userId}> — ${ACTION_LABEL[action] ?? action}`)
    .addFields({ name: "Motivo", value: reason })
    .setTimestamp();

  await sendLog(guild, cfg.logs.moderation ?? cfg.moderation.raid.logChannelId, embed);
  return ACTION_LABEL[action] ?? action;
}

function isExempt(member: GuildMember | null, channelId: string, cfg: GuildConfig): boolean {
  const spam = cfg.moderation.spam;
  if (spam.exemptChannelIds.includes(channelId)) return true;
  if (!member) return false;
  if (member.id === member.guild.ownerId) return true;
  if (member.permissions.has(PermissionFlagsBits.ManageMessages)) return true;
  return member.roles.cache.some((role) => spam.exemptRoleIds.includes(role.id));
}

/** Retorna true quando a mensagem foi tratada (apagada/punida). */
export async function handleSpam(message: Message, cfg: GuildConfig): Promise<boolean> {
  const spam = cfg.moderation.spam;
  if (!spam.enabled || !message.inGuild() || message.author.bot) return false;
  if (isExempt(message.member, message.channelId, cfg)) return false;

  let reason: string | null = null;

  if (spam.maxMentions > 0) {
    const mentions = message.mentions.users.size + message.mentions.roles.size;
    if (mentions > spam.maxMentions) reason = `${mentions} menções (limite ${spam.maxMentions})`;
  }

  const key = `${message.guildId}:${message.author.id}`;
  const now = Date.now();
  const previous = recentContent.get(key);
  const hash = message.content.trim().toLowerCase().slice(0, 120);

  if (!reason && spam.duplicateLimit > 0 && hash.length > 3 && previous?.hash === hash && now - previous.at < 30_000) {
    previous.count += 1;
    previous.at = now;
    if (previous.count >= spam.duplicateLimit) reason = `${previous.count} mensagens repetidas`;
  } else {
    recentContent.set(key, { hash, count: 1, at: now });
  }

  if (!reason) return false;

  await message.delete().catch(() => {});
  await punish(message.guild!, message.member, message.author.id, spam.action, cfg, reason);
  recentContent.delete(key);
  return true;
}

const RAID_ACTIONS: Partial<Record<AuditLogEvent, keyof GuildConfig["moderation"]["raid"]>> = {
  [AuditLogEvent.MemberBanAdd]: "ban",
  [AuditLogEvent.MemberKick]: "kick",
  [AuditLogEvent.RoleDelete]: "roleDelete",
  [AuditLogEvent.WebhookCreate]: "webhookCreate",
  [AuditLogEvent.BotAdd]: "botAdd",
  [AuditLogEvent.ChannelDelete]: "channelDelete",
};

export function raidKind(action: AuditLogEvent): keyof GuildConfig["moderation"]["raid"] | null {
  return RAID_ACTIONS[action] ?? null;
}

/** Aplica a resposta anti-raid: quarentena/remoção de cargos + log. */
export async function respondRaid(
  guild: Guild,
  executorId: string,
  kind: string,
  count: number,
  cfg: GuildConfig,
): Promise<void> {
  const raid = cfg.moderation.raid;
  const executor = await guild.members.fetch(executorId).catch(() => null);

  if (executor && executor.id !== guild.ownerId) {
    const whitelisted = executor.roles.cache.some((role) => raid.whitelistRoleIds.includes(role.id));
    if (!whitelisted) {
      if (raid.quarantineRoleId && guild.roles.cache.has(raid.quarantineRoleId)) {
        const keep = raid.quarantineRoleId;
        const removable = executor.roles.cache.filter(
          (role) => role.id !== keep && role.id !== guild.id && role.editable && !role.managed,
        );
        await executor.roles.remove(removable, "anti-raid").catch(() => {});
        await executor.roles.add(keep, "anti-raid").catch(() => {});
      } else {
        const dangerous = executor.roles.cache.filter(
          (role) => role.permissions.has(PermissionFlagsBits.Administrator) || role.permissions.has(PermissionFlagsBits.ManageGuild),
        );
        await executor.roles.remove(dangerous, "anti-raid").catch(() => {});
      }
    }
  }

  await recordModeration(guild.id, `raid_${kind}`, { count }, executorId);

  const embed = new EmbedBuilder()
    .setColor(0xb03a3a)
    .setTitle("Anti-raid")
    .setDescription(`<@${executorId}> disparou **${count}** ações de \`${kind}\` na janela.`)
    .addFields({ name: "Resposta", value: "cargos perigosos removidos / quarentena aplicada" })
    .setTimestamp();

  await sendLog(guild, raid.logChannelId ?? cfg.logs.moderation, embed);
}

export async function handleAgeGate(member: GuildMember, cfg: GuildConfig): Promise<void> {
  const gate = cfg.moderation.ageGate;
  if (!gate.enabled) return;

  const ageDays = (Date.now() - member.user.createdTimestamp) / 86_400_000;
  if (ageDays >= gate.minDays) return;

  try {
    if (gate.action === "kick") {
      await member.kick(`conta com ${Math.floor(ageDays)} dias (mínimo ${gate.minDays})`);
    } else if (gate.action === "timeout") {
      await member.timeout(gate.timeoutMinutes * 60_000, "age-gate");
    } else if (cfg.moderation.raid.quarantineRoleId) {
      await member.roles.add(cfg.moderation.raid.quarantineRoleId, "age-gate").catch(() => {});
    }
  } catch {
    /* sem permissão: segue */
  }

  await recordModeration(member.guild.id, "age_gate", { ageDays: Math.floor(ageDays), action: gate.action }, null, member.id);

  const embed = new EmbedBuilder()
    .setColor(0xb03a3a)
    .setTitle("Age-gate")
    .setDescription(`<@${member.id}> entrou com **${Math.floor(ageDays)} dias** de conta.`)
    .addFields({ name: "Ação", value: gate.action })
    .setTimestamp();

  await sendLog(member.guild, cfg.logs.memberJoin ?? cfg.moderation.raid.logChannelId, embed);
}

export async function handleWelcome(member: GuildMember, cfg: GuildConfig): Promise<void> {
  const welcome = cfg.welcome;

  if (welcome.autoRoleId) {
    const role = member.guild.roles.cache.get(welcome.autoRoleId);
    if (role?.editable) await member.roles.add(role, "cargo automático").catch(() => {});
  }

  if (!welcome.enabled || !welcome.channelId) return;
  const channel = member.guild.channels.cache.get(welcome.channelId);
  if (!channel || !channel.isTextBased()) return;

  const text = welcome.message
    .replaceAll("{user}", `<@${member.id}>`)
    .replaceAll("{server}", member.guild.name)
    .replaceAll("{memberCount}", String(member.guild.memberCount));

  if (welcome.embed) {
    const embed = new EmbedBuilder()
      .setColor(0x566fe0)
      .setDescription(text)
      .setThumbnail(member.user.displayAvatarURL({ size: 128 }))
      .setTimestamp();
    await (channel as TextChannel).send({ embeds: [embed] }).catch(() => {});
  } else {
    await (channel as TextChannel).send({ content: text, allowedMentions: { parse: [] } }).catch(() => {});
  }

  if (welcome.dm) {
    await member.send({ content: text, allowedMentions: { parse: [] } }).catch(() => {});
  }
}

export async function handleLeave(member: GuildMember | PartialGuildMember, cfg: GuildConfig): Promise<void> {
  if (!cfg.logs.memberLeave) return;
  const guild = member.guild;
  const embed = new EmbedBuilder()
    .setColor(0x8d8d9c)
    .setTitle("Membro saiu")
    .setDescription(`<@${member.id}> (${member.user?.tag ?? member.id})`)
    .setTimestamp();
  await sendLog(guild, cfg.logs.memberLeave, embed);
}
