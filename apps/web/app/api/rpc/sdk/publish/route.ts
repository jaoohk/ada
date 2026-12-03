import { NextResponse } from "next/server";
import { readSession } from "@/lib/session";
import { getPresence, kvGet } from "@/lib/store";
import { publishToService, sdkServiceConfigured } from "@/lib/sdk-service";

export const dynamic = "force-dynamic";

export async function POST() {
  const session = await readSession();
  if (!session) return NextResponse.json({ error: "não autenticado" }, { status: 401 });
  if (!sdkServiceConfigured()) {
    return NextResponse.json({ error: "SDK_SERVICE_URL não configurado" }, { status: 500 });
  }

  const stored = await kvGet<{ accessToken?: string }>(`sdk-token:${session.uid}`);
  if (!stored?.accessToken) {
    return NextResponse.json({ error: "conecte o Discord Social SDK primeiro" }, { status: 400 });
  }

  const presence = await getPresence(session.uid);
  try {
    const result = await publishToService(session.uid, stored.accessToken, presence);
    return NextResponse.json({ ok: true, service: result });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "falha ao publicar" },
      { status: 502 },
    );
  }
}
