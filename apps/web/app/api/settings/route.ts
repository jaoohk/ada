import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/session";
import { getSettings, saveSettings, type Settings } from "@/lib/store";

const PLATFORMS = new Set<Settings["platform"]>(["desktop", "web", "mobile"]);

export async function GET() {
  const session = await readSession();
  if (!session) return NextResponse.json({ error: "não autenticado" }, { status: 401 });
  return NextResponse.json({ settings: await getSettings(session.uid) });
}

export async function PUT(req: NextRequest) {
  const session = await readSession();
  if (!session) return NextResponse.json({ error: "não autenticado" }, { status: 401 });

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "json inválido" }, { status: 400 });
  }

  const current = await getSettings(session.uid);
  const platform = PLATFORMS.has(body.platform as Settings["platform"])
    ? (body.platform as Settings["platform"])
    : current.platform;

  const settings: Settings = {
    ...current,
    platform,
    keepPlatformConnected:
      typeof body.keepPlatformConnected === "boolean"
        ? body.keepPlatformConnected
        : current.keepPlatformConnected,
  };

  await saveSettings(session.uid, settings);
  return NextResponse.json({ ok: true, settings });
}
