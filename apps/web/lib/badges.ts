export type BadgeTier = {
  key: string;
  label: string;
  hours?: number;
  games?: number;
  color: string;
};

export const TIME_TIERS: BadgeTier[] = [
  { key: "casual", label: "Casual", hours: 1, color: "#6b8afd" },
  { key: "recreational", label: "Recreacional", hours: 5, color: "#5f9df7" },
  { key: "dedicated", label: "Dedicado", hours: 20, color: "#4fb0e8" },
  { key: "committed", label: "Compromissado", hours: 75, color: "#3fc0d6" },
  { key: "serious", label: "Sério", hours: 150, color: "#38cbbf" },
  { key: "devoted", label: "Devotado", hours: 300, color: "#45d3a4" },
  { key: "veteran", label: "Veterano", hours: 500, color: "#7b7bf5" },
  { key: "ironclad", label: "Ferrenho", hours: 1000, color: "#a86bf0" },
  { key: "unshakeable", label: "Inabalável", hours: 2000, color: "#d45be8" },
  { key: "eternal", label: "Eterno", hours: 5000, color: "#f05bb0" },
];

export const GAME_TIERS: BadgeTier[] = [
  { key: "experimenter", label: "Experimentador", games: 2, color: "#6b8afd" },
  { key: "excursionist", label: "Excursionista", games: 5, color: "#5f9df7" },
  { key: "enthusiast", label: "Entusiasta", games: 10, color: "#4fb0e8" },
  { key: "ranger", label: "Patrulheiro", games: 15, color: "#3fc0d6" },
  { key: "explorer", label: "Explorador", games: 20, color: "#38cbbf" },
  { key: "adventurer", label: "Aventureiro", games: 30, color: "#45d3a4" },
  { key: "voyager", label: "Navegante", games: 40, color: "#7b7bf5" },
  { key: "globetrotter", label: "Trotamundos", games: 60, color: "#a86bf0" },
  { key: "polymath", label: "Polímata", games: 80, color: "#d45be8" },
  { key: "universalist", label: "Universalista", games: 100, color: "#f05bb0" },
];

export function tierFor(value: number, tiers: BadgeTier[], field: "hours" | "games"): BadgeTier | null {
  let current: BadgeTier | null = null;
  for (const tier of tiers) {
    if (value >= (tier[field] ?? Infinity)) current = tier;
  }
  return current;
}

export function nextTier(value: number, tiers: BadgeTier[], field: "hours" | "games"): BadgeTier | null {
  return tiers.find((tier) => value < (tier[field] ?? Infinity)) ?? null;
}

export function progressTo(value: number, tier: BadgeTier | null, field: "hours" | "games"): number {
  const target = tier?.[field];
  if (!target) return 100;
  return Math.min(100, Math.round((value / target) * 100));
}
