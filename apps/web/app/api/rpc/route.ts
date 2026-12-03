import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/session";
import { agentInfo, agentTokenFor, getPresence, savePresence, type Presence } from "@/lib/store";
import { rateLimit } from "@/lib/ratelimit";

const TYPES = new Set([0, 2, 3, 4, 5]); // jogando, ouvindo, assistindo, personalizado, competindo

function text(value: unknown, min: number, max: number, fallback = ""): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim().slice(0, max);
  if (trimmed.length > 0 && trimmed.length < min) return fallback;
  return trimmed;
}

export async function GET() {
  const session = await readSession();
  if (!session) return NextResponse.json({ error: "não autenticado" }, { status: 401 });

  const [presence, agentToken] = await Promise.all([getPresence(session.uid), agentTokenFor(session.uid)]);
  const agent = await agentInfo(agentToken);
  const lastSeen = agent?.lastSeen ?? null;
  const online = Boolean(lastSeen && Date.now() - Date.parse(lastSeen) < 30_000);

  return NextResponse.json({ presence, agentToken, agent: { online, lastSeen } });
}

export async function PUT(req: NextRequest) {
  const session = await readSession();
  if (!session) return NextResponse.json({ error: "não autenticado" }, { status: 401 });
  if (!rateLimit(`rpc-save:${session.uid}`, 30, 60_000)) {
    return NextResponse.json({ error: "muitas alterações, aguarde um instante" }, { status: 429 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "json inválido" }, { status: 400 });
  }

  const buttonUrl = text(body.buttonUrl, 0, 256);
  if (buttonUrl && !/^https?:\/\//i.test(buttonUrl)) {
    return NextResponse.json({ error: "a URL do botão precisa começar com http(s)://" }, { status: 400 });
  }

  const applicationId = text(body.applicationId, 0, 20);
  if (applicationId && !/^\d{15,20}$/.test(applicationId)) {
    return NextResponse.json({ error: "application id inválido (snowflake numérico)" }, { status: 400 });
  }

  const type = Number(body.type);
  const presence: Presence = {
    enabled: Boolean(body.enabled),
    applicationId,
    gameName: text(body.gameName, 0, 128),
    type: TYPES.has(type) ? type : 0,
    customText: text(body.customText, 0, 128),
    details: text(body.details, 2, 128),
    state: text(body.state, 2, 128),
    largeImage: text(body.largeImage, 0, 256),
    largeText: text(body.largeText, 0, 128),
    smallImage: text(body.smallImage, 0, 256),
    smallText: text(body.smallText, 0, 128),
    buttonLabel: text(body.buttonLabel, 0, 32),
    buttonUrl,
    startedAt: text(body.startedAt, 0, 40),
    updatedAt: new Date().toISOString(),
  };

  await savePresence(session.uid, presence);
  return NextResponse.json({ ok: true, presence });
}
