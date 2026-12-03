"use client";

import { useEffect, useState } from "react";
import type { Settings } from "@/lib/store";

const PLATFORMS: { value: Settings["platform"]; label: string }[] = [
  { value: "desktop", label: "Desktop" },
  { value: "web", label: "Web" },
  { value: "mobile", label: "Mobile" },
];

export function PlatformForm() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/settings", { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.error ?? `HTTP ${res.status}`);
        setSettings(body.settings);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "falha ao carregar"));
  }, []);

  async function save(next: Partial<Settings>) {
    if (!settings) return;
    const merged = { ...settings, ...next };
    setSettings(merged);
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(merged),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? `HTTP ${res.status}`);
      setStatus("Plataforma atualizada.");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "falha ao salvar");
    } finally {
      setSaving(false);
    }
  }

  if (error) return <p className="err">Não consegui carregar: {error}</p>;
  if (!settings) return <p className="muted">Carregando…</p>;

  return (
    <>
      <div className="dash-head">
        <div>
          <h1>Plataforma da conta</h1>
          <p>Escolha como a sua conta aparece no Discord ao usar o token vinculado em Contas.</p>
        </div>
      </div>

      <div className="stack">
        <section className="card panel">
          <div className="panel-head panel-head-row">
            <div>
              <h2>Plataforma da conta</h2>
              <p>O RPC continua sendo controlado pelo agente local, não pela plataforma.</p>
            </div>
            <span className="panel-icon" aria-hidden="true">▤</span>
          </div>
        </section>

        <section className="card panel">
          <div className="panel-head">
            <h2>Plataforma</h2>
            <p>Define o rótulo usado nas ferramentas e no companion.</p>
          </div>

          <div className="row">
            <div className="field">
              <label htmlFor="platform">Plataforma</label>
              <select
                id="platform"
                value={settings.platform}
                onChange={(event) => save({ platform: event.target.value as Settings["platform"] })}
              >
                {PLATFORMS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field" style={{ justifyContent: "flex-end" }}>
              <label className="check-row" htmlFor="keep">
                <input
                  id="keep"
                  type="checkbox"
                  checked={settings.keepPlatformConnected}
                  onChange={(event) => save({ keepPlatformConnected: event.target.checked })}
                />
                Manter esta plataforma conectada
              </label>
            </div>
          </div>

          <p className="muted small" style={{ marginTop: 14 }}>
            {settings.keepPlatformConnected ? "Conectada" : "Desligada"} · trocar a plataforma reconecta só esta
            ferramenta. As conexões não são retomadas automaticamente após reiniciar o serviço.
          </p>

          {status ? <p className={saving ? "muted small" : "ok small"}>{status}</p> : null}
        </section>
      </div>
    </>
  );
}
