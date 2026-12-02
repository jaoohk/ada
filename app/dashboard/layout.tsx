import Link from "next/link";
import { DashboardBreadcrumb } from "@/components/dashboard-breadcrumb";
import { LogoutButton } from "@/components/logout-button";
import { NavLink } from "@/components/nav-link";
import { requireSession } from "@/lib/session";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession("/dashboard");
  const initial = (session.username || "?").trim().slice(0, 1).toUpperCase() || "?";

  return (
    <>
      <div className="ada-bg ada-bg--soft" aria-hidden="true" />
      <div className="shell">
        <aside className="side">
          <Link className="side-brand" href="/">
            <img className="brand-mark" src="/brand/mark.png" alt="" width={36} height={36} />
            <span>
              <span className="side-brand-name">
                Ada<span className="brand-dot">.</span>
              </span>
              <span className="side-brand-sub">painel do servidor</span>
            </span>
          </Link>

          <nav className="side-nav" aria-label="Navegação do dashboard">
            <span className="side-group">Presença</span>
            <NavLink href="/dashboard">Visão geral</NavLink>
            <NavLink href="/dashboard/tools/rpc">Rich Presence</NavLink>
            <a className="side-sub" href="/dashboard/tools/rpc#personalizar">
              Personalizar
            </a>
            <a className="side-sub" href="/dashboard/tools/rpc#biblioteca">
              Biblioteca de jogos
            </a>
            <NavLink href="/dashboard/tools/platform">Plataforma</NavLink>
            <NavLink href="/dashboard/tools/badges">Badges</NavLink>

            <span className="side-group">Conta</span>
            <NavLink href="/dashboard/tools/accounts">Contas</NavLink>
            <a className="side-link" href="/api/auth/login?next=/dashboard">
              Reconectar Discord
            </a>
            <LogoutButton />
          </nav>

          <div className="side-foot">
            <Link className="side-back" href="/">
              ← Voltar ao site
            </Link>
            <div className="user-card">
              {session.avatar ? (
                <img className="avatar" src={session.avatar} alt="" />
              ) : (
                <span className="avatar user-initial" aria-hidden="true">
                  {initial}
                </span>
              )}
              <div className="user-card-text">
                <span className="user-card-name">{session.username}</span>
                <span className="user-card-sub">id {session.uid}</span>
              </div>
              <svg
                className="user-card-chev"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="m7 10 5 5 5-5" />
              </svg>
            </div>
          </div>
        </aside>

        <main className="main">
          <header className="topbar">
            <DashboardBreadcrumb />
          </header>
          <div className="dash-col">{children}</div>
        </main>
      </div>
    </>
  );
}
