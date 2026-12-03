import { NextResponse, type NextRequest } from "next/server";
import { POPULAR_GAMES } from "@/lib/game-popular";

export type CatalogGame = { id: string; name: string; icon: string };

type RawGame = {
  id?: string | number;
  name?: string;
  icon_hash?: string | null;
  cover_image_hash?: string | null;
};

const TTL = 6 * 60 * 60 * 1000;
let cache: { at: number; games: CatalogGame[] } | null = null;

/** Icone oficial do jogo no CDN do Discord. `icon_hash` e o preferido; o cover serve de reserva. */
function gameIcon(id: string, iconHash?: string | null, coverHash?: string | null): string {
  const hash = iconHash || coverHash;
  if (!id || !hash) return "";
  return `https://media.discordapp.net/app-icons/${id}/${hash}.png?size=64`;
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

/** Recorte de populares na ordem curada, so jogos que existem no catalogo e tem imagem. */
function popularGames(all: CatalogGame[]): CatalogGame[] {
  const byName = new Map(all.map((game) => [game.name.toLowerCase(), game]));
  const seen = new Set<string>();
  const out: CatalogGame[] = [];

  for (const name of POPULAR_GAMES) {
    const game = byName.get(name.toLowerCase());
    if (!game || !game.icon || seen.has(game.id)) continue;
    seen.add(game.id);
    out.push(game);
  }

  return out;
}

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().toLowerCase();
  const all = await catalogue();

  if (!q) {
    const popular = popularGames(all);
    return NextResponse.json(
      { total: popular.length, games: popular, mode: "popular" },
      { headers: { "cache-control": "public, max-age=1800" } },
    );
  }

  const filtered = all.filter((game) => game.name.toLowerCase().includes(q));
  const rank = new Map(POPULAR_GAMES.map((name, index) => [name.toLowerCase(), index]));
  filtered.sort((a, b) => {
    const aRank = rank.get(a.name.toLowerCase());
    const bRank = rank.get(b.name.toLowerCase());
    if (aRank !== undefined || bRank !== undefined) {
      if (aRank === undefined) return 1;
      if (bRank === undefined) return -1;
      return aRank - bRank;
    }
    const aStarts = a.name.toLowerCase().startsWith(q) ? 0 : 1;
    const bStarts = b.name.toLowerCase().startsWith(q) ? 0 : 1;
    return aStarts - bStarts || a.name.localeCompare(b.name);
  });

  return NextResponse.json(
    { total: filtered.length, games: filtered.slice(0, 48), mode: "search" },
    { headers: { "cache-control": "public, max-age=1800" } },
  );
}
