import { NextResponse, type NextRequest } from "next/server";
import { readSession } from "@/lib/session";
import { getSettings, getUser, listAccountIds, saveSettings, unlinkAccount } from "@/lib/store";
import { avatarUrl } from "@/lib/discord";

export async function GET() {
  const session = await readSession();
  if (!session) return NextResponse.json({ error: "não autenticado" }, { status: 401 });

  const [ids, settings] = await Promise.all([listAccountIds(session.uid), getSettings(session.uid)]);
  const rows = await Promise.all(ids.map((id) => getUser(id)));

  const accounts = rows
    .filter((row): row is NonNullable<typeof row> => Boolean(row))
    .map((row) => ({
      id: row.id,
      username: row.username,
      globalName: row.globalName,
      avatar: row.avatar ? avatarUrl(row, 128) : null,
      selected: (settings.activeAccountId ?? session.uid) === row.id,
    }));

  return NextResponse.json({ accounts, activeAccountId: settings.activeAccountId ?? session.uid });
}

export async function PUT(req: NextRequest) {
  const session = await readSession();
  if (!session) return NextResponse.json({ error: "não autenticado" }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as { activeAccountId?: string };
  const ids = await listAccountIds(session.uid);
  if (!body.activeAccountId || !ids.includes(body.activeAccountId)) {
    return NextResponse.json({ error: "conta inválida" }, { status: 400 });
  }

  const settings = await getSettings(session.uid);
  await saveSettings(session.uid, { ...settings, activeAccountId: body.activeAccountId });
  return NextResponse.json({ ok: true, activeAccountId: body.activeAccountId });
}

export async function DELETE(req: NextRequest) {
  const session = await readSession();
  if (!session) return NextResponse.json({ error: "não autenticado" }, { status: 401 });

  const id = req.nextUrl.searchParams.get("id") ?? "";
  if (!id || id === session.uid) {
    return NextResponse.json({ error: "não é possível remover a conta principal" }, { status: 400 });
  }

  await unlinkAccount(session.uid, id);
  return NextResponse.json({ ok: true });
}
