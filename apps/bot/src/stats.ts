import { sql } from "drizzle-orm";
import { createDb, dailyStats, memberActivity } from "@ada/db";

export const XP_PER_MESSAGE = 20;
export const XP_COOLDOWN_MS = 60_000;
export const XP_PER_VOICE_MINUTE = 5;

/** Nível = floor(sqrt(xp / 100)). 0 até 100 xp, 1 a partir de 100, 2 a partir de 400… */
export function levelFromXp(xp: number): number {
  if (xp < 100) return 0;
  return Math.floor(Math.sqrt(xp / 100));
}

export function xpForLevel(level: number): number {
  return level * level * 100;
}

type DayBucket = {
  guildId: string;
  date: string;
  channelId: string;
  messages: number;
  voiceSeconds: number;
  joins: number;
  leaves: number;
};

type MemberBucket = {
  guildId: string;
  userId: string;
  messages: number;
  voiceSeconds: number;
  xp: number;
  lastActiveAt: Date;
  lastXpAt: Date | null;
};

const dayBuffer = new Map<string, DayBucket>();
const memberBuffer = new Map<string, MemberBucket>();
const xpCooldown = new Map<string, number>();

const day = (value = new Date()) => value.toISOString().slice(0, 10);

function dayKey(guildId: string, channelId: string, date = day()): string {
  return `${guildId}:${date}:${channelId}`;
}

function memberKey(guildId: string, userId: string): string {
  return `${guildId}:${userId}`;
}

function bumpDay(guildId: string, channelId: string, field: "messages" | "joins" | "leaves", amount = 1): void {
  const key = dayKey(guildId, channelId);
  const bucket =
    dayBuffer.get(key) ??
    { guildId, date: day(), channelId, messages: 0, voiceSeconds: 0, joins: 0, leaves: 0 };
  bucket[field] += amount;
  dayBuffer.set(key, bucket);
}

function bumpMember(
  guildId: string,
  userId: string,
  patch: Partial<Pick<MemberBucket, "messages" | "voiceSeconds" | "xp" | "lastXpAt">>,
): void {
  const key = memberKey(guildId, userId);
  const now = new Date();
  const bucket =
    memberBuffer.get(key) ??
    { guildId, userId, messages: 0, voiceSeconds: 0, xp: 0, lastActiveAt: now, lastXpAt: null };
  bucket.messages += patch.messages ?? 0;
  bucket.voiceSeconds += patch.voiceSeconds ?? 0;
  bucket.xp += patch.xp ?? 0;
  if (patch.lastXpAt) bucket.lastXpAt = patch.lastXpAt;
  bucket.lastActiveAt = now;
  memberBuffer.set(key, bucket);
}

export function countMessage(guildId: string, channelId: string, userId: string): number {
  bumpDay(guildId, channelId, "messages");
  let xp = 0;
  const key = memberKey(guildId, userId);
  const last = xpCooldown.get(key) ?? 0;
  if (Date.now() - last >= XP_COOLDOWN_MS) {
    xp = XP_PER_MESSAGE;
    xpCooldown.set(key, Date.now());
  }
  bumpMember(guildId, userId, { messages: 1, xp, ...(xp ? { lastXpAt: new Date() } : {}) });
  return xp;
}

export function countVoice(guildId: string, userId: string, seconds: number): void {
  if (seconds <= 0) return;
  bumpDay(guildId, "", "messages", 0);
  const key = dayKey(guildId, "");
  const bucket = dayBuffer.get(key) ?? { guildId, date: day(), channelId: "", messages: 0, voiceSeconds: 0, joins: 0, leaves: 0 };
  bucket.voiceSeconds += seconds;
  dayBuffer.set(key, bucket);

  bumpMember(guildId, userId, {
    voiceSeconds: seconds,
    xp: Math.floor((seconds / 60) * XP_PER_VOICE_MINUTE),
  });
}

export function countJoin(guildId: string): void {
  bumpDay(guildId, "", "joins");
}

export function countLeave(guildId: string): void {
  bumpDay(guildId, "", "leaves");
}

/** Escreve os buffers no banco. Chamado a cada ~20s pelo worker. */
export async function flushStats(): Promise<{ days: number; members: number }> {
  if (dayBuffer.size === 0 && memberBuffer.size === 0) return { days: 0, members: 0 };

  const db = createDb();
  const days = [...dayBuffer.values()];
  const members = [...memberBuffer.values()];
  dayBuffer.clear();
  memberBuffer.clear();

  for (const bucket of days) {
    await db
      .insert(dailyStats)
      .values(bucket)
      .onConflictDoUpdate({
        target: [dailyStats.guildId, dailyStats.date, dailyStats.channelId],
        set: {
          messages: sql`${dailyStats.messages} + ${bucket.messages}`,
          voiceSeconds: sql`${dailyStats.voiceSeconds} + ${bucket.voiceSeconds}`,
          joins: sql`${dailyStats.joins} + ${bucket.joins}`,
          leaves: sql`${dailyStats.leaves} + ${bucket.leaves}`,
        },
      });
  }

  for (const bucket of members) {
    const level = levelFromXp(bucket.xp + 0);
    await db
      .insert(memberActivity)
      .values({
        guildId: bucket.guildId,
        userId: bucket.userId,
        messages: bucket.messages,
        voiceSeconds: bucket.voiceSeconds,
        xp: bucket.xp,
        level,
        lastActiveAt: bucket.lastActiveAt,
        lastXpAt: bucket.lastXpAt,
      })
      .onConflictDoUpdate({
        target: [memberActivity.guildId, memberActivity.userId],
        set: {
          messages: sql`${memberActivity.messages} + ${bucket.messages}`,
          voiceSeconds: sql`${memberActivity.voiceSeconds} + ${bucket.voiceSeconds}`,
          xp: sql`${memberActivity.xp} + ${bucket.xp}`,
          level: sql`floor(sqrt((${memberActivity.xp} + ${bucket.xp}) / 100.0))`,
          lastActiveAt: bucket.lastActiveAt,
        },
      });
  }

  return { days: days.length, members: members.length };
}
