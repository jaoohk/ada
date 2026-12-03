"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "@/components/landing/icons";

type IconName = React.ComponentProps<typeof Icon>["name"];

const MAIN: { href: string; label: string; icon: IconName }[] = [
  { href: "/dashboard", label: "Visão geral", icon: "chart" },
  { href: "/dashboard/servers", label: "Servidor", icon: "server" },
  { href: "/dashboard/tools/rpc", label: "Rich Presence", icon: "presence" },
  { href: "/dashboard/tools/platform", label: "Plataforma", icon: "monitor" },
  { href: "/dashboard/tools/badges", label: "Badges", icon: "badge" },
];

const ACCOUNT: { href: string; label: string; icon: IconName }[] = [
  { href: "/dashboard/tools/accounts", label: "Contas", icon: "users" },
];

const SUBITEMS = [
  { hash: "#personalizar", label: "Personalizar" },
  { hash: "#biblioteca", label: "Biblioteca de jogos" },
];

function useHash(): string {
  const [hash, setHash] = useState("");
  useEffect(() => {
    const sync = () => setHash(window.location.hash);
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  return hash;
}

function isActive(pathname: string, href: string): boolean {
  return href === "/dashboard" ? pathname === href : pathname.startsWith(href);
}

export function SidebarNav() {
  const pathname = usePathname() ?? "/dashboard";
  const hash = useHash();

  const rpcActive = pathname.startsWith("/dashboard/tools/rpc");
  const activeSub = hash === "#biblioteca" ? "#biblioteca" : "#personalizar";

  return (
    <nav className="side-nav" aria-label="Navegação do dashboard">
      <div className="side-section">
        <p className="side-group" id="side-group-presenca">
          Presença
        </p>
        <ul className="side-list" aria-labelledby="side-group-presenca">
          <li>
            <Link
              className={`side-link${isActive(pathname, "/dashboard") ? " active" : ""}`}
              href="/dashboard"
              aria-current={isActive(pathname, "/dashboard") ? "page" : undefined}
            >
              <Icon name="chart" size={16} />
              <span>Visão geral</span>
            </Link>
          </li>

          <li>
            <Link
              className={`side-link${isActive(pathname, "/dashboard/servers") ? " active" : ""}`}
              href="/dashboard/servers"
              aria-current={isActive(pathname, "/dashboard/servers") ? "page" : undefined}
            >
              <Icon name="server" size={16} />
              <span>Servidores</span>
            </Link>
          </li>

          <li>
            <Link
              className={`side-link${rpcActive ? " active" : ""}`}
              href="/dashboard/tools/rpc"
              aria-current={rpcActive ? "page" : undefined}
            >
              <Icon name="presence" size={16} />
              <span>Rich Presence</span>
            </Link>

            <ul className="side-subnav" aria-label="Rich Presence">
              {SUBITEMS.map((item) => {
                const active = rpcActive && activeSub === item.hash;
                return (
                  <li key={item.hash}>
                    <a
                      className={`side-sub${active ? " active" : ""}`}
                      href={`/dashboard/tools/rpc${item.hash}`}
                      aria-current={active ? "page" : undefined}
                    >
                      {item.label}
                    </a>
                  </li>
                );
              })}
            </ul>
          </li>

          {MAIN.slice(3).map((item) => (
            <li key={item.href}>
              <Link
                className={`side-link${isActive(pathname, item.href) ? " active" : ""}`}
                href={item.href}
                aria-current={isActive(pathname, item.href) ? "page" : undefined}
              >
                <Icon name={item.icon} size={16} />
                <span>{item.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <div className="side-section side-section--account">
        <p className="side-group" id="side-group-conta">
          Conta
        </p>
        <ul className="side-list" aria-labelledby="side-group-conta">
          {ACCOUNT.map((item) => (
            <li key={item.href}>
              <Link
                className={`side-link${isActive(pathname, item.href) ? " active" : ""}`}
                href={item.href}
                aria-current={isActive(pathname, item.href) ? "page" : undefined}
              >
                <Icon name={item.icon} size={16} />
                <span>{item.label}</span>
              </Link>
            </li>
          ))}
          <li>
            <a className="side-link" href="/api/auth/login?next=/dashboard">
              <Icon name="refresh" size={16} />
              <span>Reconectar Discord</span>
            </a>
          </li>
        </ul>
      </div>
    </nav>
  );
}
