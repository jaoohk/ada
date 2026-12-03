import { NextResponse } from "next/server";
import { readSession } from "@/lib/session";
import { getUser } from "@/lib/store";

export async function GET() {
  const session = await readSession();
  if (!session) return NextResponse.json({ authenticated: false });

  const user = await getUser(session.uid);
  return NextResponse.json({
    authenticated: true,
    user: {
      id: session.uid,
      username: user?.username ?? session.username,
      globalName: user?.globalName ?? null,
      avatar: session.avatar,
      guilds: user?.guilds.length ?? 0,
    },
  });
}
