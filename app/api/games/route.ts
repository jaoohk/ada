import { NextResponse, type NextRequest } from "next/server";

export type CatalogGame = { id: string; name: string; icon: string };

type RawGame = {
  id?: string | number;
  name?: string;
  icon_hash?: string | null;
  cover_image_hash?: string | null;
};

const TTL = 6 * 60 * 60 * 1000;
let cache: { at: number; games: CatalogGame[] } | null = null;

/** Ícone oficial do jogo no CDN do Discord. `icon_hash` é o preferido; o cover serve de reserva. */
function gameIcon(id: string, iconHash?: string | null, coverHash?: string | null): string {
  const hash = iconHash || coverHash;
  if (!id || !hash) return "";
  return `https://cdn.discordapp.com/app-icons/${id}/${hash}.png?size=64`;
}

async function catalogue(): Promise<CatalogGame[]> {
  if (cache && Date.now() - cache.at < TTL) return cache.games;

  try {
    const res = await fetch("https://cdn.discordapp.com/detectables/games.json", {
      cache: "no-store",
    });
    if (!res.ok) return cache?.games ?? [];
    const raw = (await res.json()) as RawGame[];
    const games = raw
      .map((game) => {
        const id = String(game.id ?? "");
        return {
          id,
          name: (game.name ?? "").trim(),
          icon: gameIcon(id, game.icon_hash, game.cover_image_hash),
        };
      })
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
