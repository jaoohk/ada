"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const active = href === "/dashboard" ? pathname === href : pathname?.startsWith(href);
  return (
    <Link className={`side-link${active ? " active" : ""}`} href={href}>
      {children}
    </Link>
  );
}
