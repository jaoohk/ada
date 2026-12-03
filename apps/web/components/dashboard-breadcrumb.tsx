"use client";

import { usePathname } from "next/navigation";

const ROUTES: Record<string, [string, string]> = {
  "/dashboard": ["Início", "Visão geral"],
  "/dashboard/tools/rpc": ["Ferramentas", "RPC"],
  "/dashboard/tools/platform": ["Ferramentas", "Plataforma"],
  "/dashboard/tools/badges": ["Ferramentas", "Badges"],
  "/dashboard/tools/accounts": ["Ferramentas", "Contas"],
};

export function DashboardBreadcrumb() {
  const pathname = usePathname() ?? "/dashboard";
  const [group, label] = ROUTES[pathname] ?? ["Início", "Visão geral"];

  return (
    <nav className="crumbs" aria-label="Você está em">
      <span>{group}</span>
      <span className="sep" aria-hidden="true">
        ›
      </span>
      <span className="current" aria-current="page">
        {label}
      </span>
    </nav>
  );
}
