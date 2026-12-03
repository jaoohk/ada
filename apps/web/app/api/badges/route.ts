import { NextResponse, type NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { readSession } from "@/lib/session";
import { getBadgeJob, getStats, saveBadgeJob, type BadgeJob } from "@/lib/store";

export async function GET() {
  const session = await readSession();
  if (!session) return NextResponse.json({ error: "não autenticado" }, { status: 401 });

  const [stats, job] = await Promise.all([getStats(session.uid), getBadgeJob(session.uid)]);
  return NextResponse.json({ stats, job });
}

export async function POST(req: NextRequest) {
  const session = await readSession();
  if (!session) return NextResponse.json({ error: "não autenticado" }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as { hours?: number };
  const hours = Number(body.hours);
  if (!Number.isFinite(hours) || hours < 1 || hours > 5000) {
    return NextResponse.json({ error: "informe entre 1 e 5000 horas" }, { status: 400 });
  }

  const now = new Date().toISOString();
  const job: BadgeJob = {
    id: randomUUID(),
    kind: "hours",
    hours: Math.round(hours),
    status: "queued",
    createdAt: now,
    updatedAt: now,
  };

  await saveBadgeJob(session.uid, job);
  return NextResponse.json({ ok: true, job });
}
