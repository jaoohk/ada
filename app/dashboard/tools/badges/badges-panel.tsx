"use client";

import { useEffect, useState } from "react";
import { GAME_TIERS, TIME_TIERS, nextTier, progressTo, tierFor, type BadgeTier } from "@/lib/badges";
import { BadgeIcon } from "@/components/badge-icon";

type Stats = { hours: number; games: number; updatedAt: string };
type Job = {
  id: string;
  status: "queued" | "running" | "done" | "failed";
  hours: number;
  createdAt: string;
  updatedAt: string;
  message?: string;
};

const JOB_LABEL: Record<Job["status"], string> = {
  queued: "Na fila do agente",
  running: "Enviando ao Discord",
  done: "Enviado — aguardando o Discord",
  failed: "Falhou",
};

export function BadgesPanel() {
  const [tab, setTab] = useState<"hours" | "games">("hours");
  const [stats, setStats] = useState<Stats | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [hours, setHours] = useState("500");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/badges", { cache: "no-store" });
    if (!res.ok) return;
    const body = (await res.json()) as { stats: Stats; job: Job | null };
    setStats(body.stats);
    setJob(body.job);
  }

  useEffect(() => {
    void load();
  }, []);

  const field = tab === "hours" ? "hours" : "games";
  const tiers = tab === "hours" ? TIME_TIERS : GAME_TIERS;
  const value = tab === "hours" ? (stats?.hours ?? 0) : (stats?.games ?? 0);
  const current = tierFor(value, tiers, field);
  const next = nextTier(value, tiers, field);
  const pct = next ? progressTo(value, next, field) : 100;

  async function send() {
    setBusy(true);
    setNote(null);
    try {
      const res = await fetch("/api/badges", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ hours: Number(hours) }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? `HTTP ${res.status}`);
      setJob(body.job);
      setNote("Pedido criado. O agente local envia quando estiver online.");
    } catch (error) {
      setNote(error instanceof Error ? error.message : "falha ao enviar");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="dash-head">
        <div>
          <h1>Badges</h1>
          <p>Tempo jogado e jogos distintos da sua conta.</p>
        </div>
      </div>

      <div className="badges-toolbar">
        <div className="tabs" role="tablist" aria-label="Métricas">
          <button
            className="tab"
            type="button"
            role="tab"
            aria-selected={tab === "hours"}
            onClick={() => setTab("hours")}
          >
            Tempo jogado
          </button>
          <button
            className="tab"
            type="button"
            role="tab"
            aria-selected={tab === "games"}
            onClick={() => setTab("games")}
          >
            Jogos distintos
          </button>
        </div>
        <button className="icon-btn" type="button" onClick={() => void load()} aria-label="Atualizar">
          ↻
        </button>
      </div>

      <div key={tab} className="tab-panel">
      <section className="card panel metric-card">
        <div className="panel-head">
          <h2>{tab === "hours" ? "Tempo jogado" : "Jogos distintos"}</h2>
          <p>Informado pelo Discord</p>
        </div>

        <div className="metric-row">
          <span className={`badge-orb${current ? "" : " is-empty"}`} aria-hidden="true">
            <BadgeIcon kind={tab === "hours" ? "time" : "variety"} size={22} />
          </span>
          <div>
            <div className="metric-tier">{current?.label ?? "Sem badge ainda"}</div>
            <div className="metric-value">
              {tab === "hours" ? `${value.toLocaleString("pt-BR")} h` : `${value.toLocaleString("pt-BR")} jogos`}
            </div>
            <div className="metric-next">
              {next ? `${next.label} · ${next[field]}${tab === "hours" ? " h" : " jogos"}` : "Nível máximo"}
            </div>
          </div>
        </div>

        <div className="progress" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <span style={{ width: `${pct}%` }} />
        </div>
      </section>

      <div className="two-col badges-cols">
        <section className="stack">
          <div className="panel-head">
            <h2>Badges disponíveis</h2>
          </div>
          <div className="badge-grid">
            {tiers.map((tier: BadgeTier) => {
              const reached = value >= (tier[field] ?? Infinity);
              return (
                <div key={tier.key} className={`badge-tile${reached ? " is-reached" : ""}`}>
                  <span className="badge-icon" style={{ color: tier.color }} aria-hidden="true">
                    <BadgeIcon kind={tab === "hours" ? "time" : "variety"} size={18} />
                  </span>
                  <div>
                    <div className="badge-label">{tier.label}</div>
                    <div className="badge-req">
                      {tier[field]}
                      {tab === "hours" ? " h" : " jogos"}
                    </div>
                  </div>
                  <span className="badge-state">{reached ? "Conquistada" : "Bloqueada"}</span>
                </div>
              );
            })}
          </div>
        </section>

        <div className="stack">
          {tab === "hours" ? (
            <section className="card panel">
              <div className="panel-head">
                <h2>Enviar horas</h2>
                <p>O envio é feito no console do Discord, com o script gerado aqui.</p>
              </div>

              <div className="field">
                <label htmlFor="badge-hours">Horas</label>
                <input
                  id="badge-hours"
                  type="number"
                  min={1}
                  max={5000}
                  value={hours}
                  onChange={(event) => setHours(event.target.value)}
                />
              </div>

              <button className="btn btn-primary btn-block" type="button" onClick={() => void send()} disabled={busy}>
                {busy ? "Enviando…" : "Enviar horas"}
              </button>

              {note ? <p className="muted small" style={{ marginTop: 10 }}>{note}</p> : null}

              {job ? (
                <div className="job-card">
                  <div className="job-head">
                    <span className={`job-dot job-${job.status}`} aria-hidden="true" />
                    {JOB_LABEL[job.status]}
                  </div>
                  <p className="muted small">{job.hours} h · o Discord leva de 24 a 48 h para contabilizar.</p>
                  {job.message ? <p className="muted small">{job.message}</p> : null}

                  {job.status !== "done" ? (
                    <button
                      className="btn btn-ghost btn-block"
                      type="button"
                      style={{ marginTop: 10 }}
                      onClick={async () => {
                        const res = await fetch("/api/badges/script", { cache: "no-store" });
                        if (!res.ok) {
                          setNote("Nenhum envio pendente.");
                          return;
                        }
                        await navigator.clipboard.writeText(await res.text());
                        setNote("Script copiado. Abra o Discord (Ctrl+Shift+I), cole no Console e rode.");
                      }}
                    >
                      Copiar script do console
                    </button>
                  ) : null}
                </div>
              ) : null}
            </section>
          ) : (
            <section className="card panel">
              <div className="panel-head">
                <h2>Próxima evolução</h2>
                <p>Os jogos distintos são contados pelo Discord a partir do que você joga.</p>
              </div>
              <p className="muted small">
                Instale e abra jogos diferentes com o Discord aberto. O agente local não altera essa contagem.
              </p>
            </section>
          )}
        </div>
      </div>
      </div>
    </>
  );
}
