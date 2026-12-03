"use client";

import { useState } from "react";
import { Icon } from "@/components/landing/icons";

export function LogoutButton() {
  const [loading, setLoading] = useState(false);

  return (
    <button
      type="button"
      className="side-logout"
      disabled={loading}
      onClick={async () => {
        setLoading(true);
        await fetch("/api/auth/logout", { method: "POST" });
        window.location.href = "/";
      }}
    >
      <Icon name="logout" size={16} />
      <span>{loading ? "Saindo…" : "Sair"}</span>
    </button>
  );
}
