export function AdaPortrait({ variant = "row" }: { variant?: "row" | "plate" }) {
  if (variant === "plate") {
    return (
      <figure className="plate hero-art" aria-hidden="true">
        <img src="/brand/portrait.png" alt="" width={720} height={1034} />
        <figcaption>
          <span>Ada Lovelace</span>
          <span>halftone / azul</span>
        </figcaption>
      </figure>
    );
  }

  return (
    <figure className="plate plate-row" aria-hidden="true">
      <img src="/brand/portrait.png" alt="" width={720} height={1034} />
      <div className="plate-meta">
        <strong>Ada Lovelace</strong>
        <span>retrato em halftone</span>
        <span>arquivo 01 / azul</span>
      </div>
    </figure>
  );
}
