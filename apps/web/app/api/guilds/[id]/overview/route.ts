import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { createDb, guildSettings } from "@ada/db";
import { requireGuildAccess } from "@/lib/guild-access";

export const dynamic = "force-dynamic";

/** Exemplo de rota protegida por guild: 401 sem sessão, 403 sem permissão. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await requireGuildAccess(id);
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  let settings: unknown = null;
  try {
    const [row] = await createDb()
      .select()
      .from(guildSettings)
      .where(eq(guildSettings.guildId, access.guild.id))
      .limit(1);
    settings = row ?? null;
  } catch {
    settings = null;
  }

  return NextResponse.json({
    guild: access.guild,
    settings,
  });
}
