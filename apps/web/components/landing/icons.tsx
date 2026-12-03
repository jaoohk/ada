const PATHS: Record<string, string> = {
  presence:
    "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 4.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9Z",
  shield:
    "M12 3 4.5 6v5.5c0 4.4 3.1 8.4 7.5 9.5 4.4-1.1 7.5-5.1 7.5-9.5V6L12 3Z",
  bolt: "M13 2 4 14h7l-1 8 9-12h-7l1-8Z",
  ticket:
    "M3 9a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2 2 2 0 0 0 0 4 2 2 0 0 1-2 2H5a2 2 0 0 1-2-2 2 2 0 0 0 0-4Zm6-2v10",
  chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  trophy:
    "M8 4h8v5a4 4 0 0 1-8 0V4Zm0 1H5v2a3 3 0 0 0 3 3m8-5h3v2a3 3 0 0 1-3 3M10 15h4v3h3v2H7v-2h3v-3Z",
  badge:
    "m12 3 2.2 2.2 3.1-.3.3 3.1L20 10.2 17.8 12 20 13.8l-2.4 2.2-.3 3.1-3.1-.3L12 21l-2.2-2.2-3.1.3-.3-3.1L4 13.8 6.2 12 4 10.2l2.4-2.2.3-3.1 3.1.3L12 3Z",
  users:
    "M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 7a3 3 0 1 1 0 6 3 3 0 0 1 0-6Zm13 12v-1a4 4 0 0 0-3-3.9M16 7a3 3 0 0 1 0 6",
  server:
    "M4 4h16v6H4V4Zm0 10h16v6H4v-6Zm3-7h.01M7 17h.01",
  lock: "M6 11h12v9H6v-9Zm3 0V8a3 3 0 0 1 6 0v3",
  spark:
    "m12 3 1.8 4.8L18 9.5l-3.6 2.8.9 4.7-3.3-2.4-3.3 2.4.9-4.7L6 9.5l4.2-1.7L12 3Z",
  cursor: "M4 3l7 18 2.5-7.5L21 11 4 3Z",
  refresh: "M20.5 12a8.5 8.5 0 1 1-2.4-5.9M21 3.5v5.2h-5.2",
  monitor: "M3 5h18v11H3V5Zm6 15h6M12 16v4",
  logout: "M15 4h3.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H15M10 16l-4-4 4-4M6 12h10",
};

export function Icon({ name, size = 18 }: { name: keyof typeof PATHS; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
