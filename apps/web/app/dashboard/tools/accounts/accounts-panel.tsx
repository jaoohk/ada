"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Account = {
  id: string;
  username: string;
  globalName: string | null;
  avatar: string | null;
  selected: boolean;
};

export function AccountsPanel() {
  const [accounts, setAccounts] = useState<Account[] | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/accounts", { cache: "no-store" });
    if (!res.ok) return;
    const body = (await res.json()) as { accounts: Account[] };
    setAccounts(body.accounts);
  }

  useEffect(() => {
    void load();
  }, []);

  async function select(id: string) {
    setBusy(id);
    setNote(null);
    try {
      const res = await fetch("/api/accounts", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ activeAccountId: id }),
      });
      if (!res.ok) throw new Error("falha ao selecionar");
      await load();
      setNote("Conta selecionada para as ferramentas.");
    } catch (error) {
      setNote(error instanceof Error ? error.message : "erro");
    } finally {
      setBusy(null);
    }
  }

  async function remove(id: string) {
    setBusy(id);
    setNote(null);
    try {
      const res = await fetch(`/api/accounts?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "falha ao remover");
      await load();
      setNote("Conta removida.");
    } catch (error) {
      setNote(error instanceof Error ? error.message : "erro");
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <div className="dash-head">
        <div>
          <h1>Suas contas</h1>
          <p>Conecte e gerencie apenas contas suas.</p>
        </div>
      </div>

      <section className="card panel">
        <div className="panel-head panel-head-row">
          <div>
            <h2>Contas vinculadas</h2>
            <p>Gerencie até 25 contas. A seleção é compartilhada entre as ferramentas.</p>
          </div>
          <Link className="btn btn-ghost" href="/api/auth/login?link=1&next=/dashboard/tools/accounts">
            + Adicionar
          </Link>
        </div>

        {!accounts ? <p className="muted">Carregando…</p> : null}

        <div className="account-list">
          {(accounts ?? []).map((account) => (
            <div key={account.id} className={`account-row${account.selected ? " is-selected" : ""}`}>
              <AccountAvatar account={account} />

              <div className="account-id">
                <span className="account-name">{account.globalName ?? account.username}</span>
                <span className="account-handle">@{account.username}</span>
              </div>

              <div className="account-actions">
                <button
                  className={`btn btn-ghost btn-sm${account.selected ? " is-on" : ""}`}
                  type="button"
                  onClick={() => void select(account.id)}
                  disabled={busy === account.id || account.selected}
                >
                  {account.selected ? (
                    <>
                      <CheckIcon /> Selecionada
                    </>
                  ) : (
                    "Selecionar"
                  )}
                </button>
                <button
                  className="icon-btn"
                  type="button"
                  aria-label="Remover conta"
                  title="Remover conta"
                  onClick={() => void remove(account.id)}
                  disabled={busy === account.id}
                >
                  <TrashIcon />
                </button>
              </div>
            </div>
          ))}
        </div>

        {note ? <p className="muted small" style={{ marginTop: 12 }}>{note}</p> : null}
      </section>
    </>
  );
}

function AccountAvatar({ account }: { account: Account }) {
  const [failed, setFailed] = useState(false);
  const initial = (account.username[0] ?? "?").toUpperCase();

  if (account.avatar && !failed) {
    return (
      <img
        className="avatar"
        src={account.avatar}
        alt=""
        width={36}
        height={36}
        onError={() => setFailed(true)}
      />
    );
  }

  return <span className="avatar user-initial">{initial}</span>;
}

function CheckIcon() {
  return (
    <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v5M14 11v5" />
    </svg>
  );
}
