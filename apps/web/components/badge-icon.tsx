export function BadgeIcon({ kind, size = 20 }: { kind: "time" | "variety"; size?: number }) {
  if (kind === "time") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M17.3 5H6.7a4 4 0 0 0-3.9 3.1l-1.2 4.5a2 2 0 0 0 3.3 1.9L8 12h8l3.1 2.5a2 2 0 0 0 3.3-1.9l-1.2-4.5A4 4 0 0 0 17.3 5Z" />
      <path d="M8 12v3a4 4 0 0 0 8 0v-3" />
      <path d="M6 11h4M8 9v4M15 12h.01M18 10h.01" />
    </svg>
  );
}
