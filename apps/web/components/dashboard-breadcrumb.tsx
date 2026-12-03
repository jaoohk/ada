"use client";

import { usePathname } from "next/navigation";

const ROUTES: Record<string, [string, string]> = {
  "/dashboard": ["Início", "Visão geral"],
  "/dashboard/servers": ["Servidor", "Servidores"],
  "/dashboard/tools/rpc": ["Ferramentas", "RPC"],
  "/dashboard/tools/platform": ["Ferramentas", "Plataforma"],
  "/dashboard/tools/badges": ["Ferramentas", "Badges"],
  "/dashboard/tools/accounts": ["Ferramentas", "Contas"],
};

export function DashboardBreadcrumb() {
  const pathname = usePathname() ?? "/dashboard";

  let group = "Início";
  let label = "Visão geral";

  const exact = ROUTES[pathname];
  if (exact) {
    [group, label] = exact;
  } else if (/^\/dashboard\/servers\/[^/]+\/moderation$/.test(pathname)) {
    group = "Servidor";
    label = "Moderação";
  } else if (/^\/dashboard\/servers\/[^/]+$/.test(pathname)) {
    group = "Servidor";
    label = "Painel";
  }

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
