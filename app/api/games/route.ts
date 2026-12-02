import { NextResponse, type NextRequest } from "next/server";

export type CatalogGame = { id: string; name: string };

const TTL = 6 * 60 * 60 * 1000;
let cache: { at: number; games: CatalogGame[] } | null = null;

async function catalogue(): Promise<CatalogGame[]> {
  if (cache && Date.now() - cache.at < TTL) return cache.games;

  try {
    const res = await fetch("https://cdn.discordapp.com/detectables/games.json", {
      next: { revalidate: 21600 },
    });
    if (!res.ok) return cache?.games ?? [];
    const raw = (await res.json()) as Array<{ id?: string | number; name?: string }>;
    const games = raw
      .map((game) => ({ id: String(game.id ?? ""), name: (game.name ?? "").trim() }))
      .filter((game) => game.id && game.name)
      .sort((a, b) => a.name.localeCompare(b.name));

    cache = { at: Date.now(), games };
    return games;
  } catch {
    return cache?.games ?? [];
  }
}

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().toLowerCase();
  const all = await catalogue();
  const filtered = q ? all.filter((game) => game.name.toLowerCase().includes(q)) : all;

  return NextResponse.json(
    { total: filtered.length, games: filtered.slice(0, 48) },
    { headers: { "cache-control": "public, max-age=1800" } },
  );
}
