"use client";

import { useEffect } from "react";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[dashboard]", error);
  }, [error]);

  return (
    <section className="card panel">
      <div className="panel-head">
        <h2>Não consegui carregar esta página</h2>
        <p>{error.message || "erro inesperado"}. Se persistir, recarregue com Ctrl+Shift+R.</p>
      </div>
      <button className="btn btn-primary" type="button" onClick={reset}>
        Tentar de novo
      </button>
    </section>
  );
}
