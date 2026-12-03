import Link from "next/link";
import { DashboardBreadcrumb } from "@/components/dashboard-breadcrumb";
import { LogoutButton } from "@/components/logout-button";
import { SidebarNav } from "@/components/sidebar-nav";
import { Icon } from "@/components/landing/icons";
import { buildInviteUrl } from "@/lib/discord";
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

          <SidebarNav />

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

            <div className="side-foot-sep" aria-hidden="true" />
            <LogoutButton />
          </div>
        </aside>

        <main className="main">
          <header className="topbar">
            <DashboardBreadcrumb />
            <a
              className="btn btn-primary btn-sm invite-btn"
              href={buildInviteUrl()}
              target="_blank"
              rel="noreferrer"
            >
              <Icon name="spark" size={14} />
              Convidar a Ada
            </a>
          </header>
          <div className="dash-col">{children}</div>
        </main>
      </div>
    </>
  );
}
