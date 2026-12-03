import { NextResponse, type NextRequest } from "next/server";
import { agentInfo, getBadgeJob, getStats, saveBadgeJob, saveStats } from "@/lib/store";

function tokenOf(req: NextRequest): string {
  const header = req.headers.get("authorization");
  return (header?.startsWith("Bearer ") ? header.slice(7) : req.nextUrl.searchParams.get("token")) ?? "";
}

export async function GET(req: NextRequest) {
  const info = await agentInfo(tokenOf(req));
  if (!info) return NextResponse.json({ error: "token inválido" }, { status: 401 });

  const job = await getBadgeJob(info.uid);
  return NextResponse.json({ job }, { headers: { "cache-control": "no-store" } });
}

export async function POST(req: NextRequest) {
  const info = await agentInfo(tokenOf(req));
  if (!info) return NextResponse.json({ error: "token inválido" }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as {
    status?: "running" | "done" | "failed";
    message?: string;
  };

  const job = await getBadgeJob(info.uid);
  if (!job) return NextResponse.json({ error: "sem job" }, { status: 404 });

  const status = body.status === "done" || body.status === "failed" || body.status === "running" ? body.status : "running";

  if (status === "done") {
    const stats = await getStats(info.uid);
    await saveStats(info.uid, {
      ...stats,
      hours: stats.hours + job.hours,
      updatedAt: new Date().toISOString(),
    });
  }

  const updated = {
    ...job,
    status,
    message: typeof body.message === "string" ? body.message.slice(0, 200) : job.message,
    updatedAt: new Date().toISOString(),
  };

  await saveBadgeJob(info.uid, updated);
  return NextResponse.json({ ok: true, job: updated });
}
