import Link from "next/link";
import { requireSession } from "@/lib/session";
import {
  getPresence,
  getSettings,
  getStats,
  getUser,
  listAccountIds,
} from "@/lib/store";
import { sdkServiceConfigured, sdkServiceStatus } from "@/lib/sdk-service";
import { TIME_TIERS, nextTier, progressTo, tierFor } from "@/lib/badges";
import { BadgeIcon } from "@/components/badge-icon";
import { Icon } from "@/components/landing/icons";

const PLATFORM_LABEL: Record<string, string> = {
  desktop: "Desktop",
  web: "Web",
  mobile: "Mobile",
};

export default async function DashboardPage() {
  const session = await requireSession("/dashboard");
  const [user, presence, settings, stats, accountIds] = await Promise.all([
    getUser(session.uid),
    getPresence(session.uid),
    getSettings(session.uid),
    getStats(session.uid),
    listAccountIds(session.uid),
  ]);

  const sdkConfigured = sdkServiceConfigured();
  const sdkStatus = sdkConfigured ? await sdkServiceStatus(session.uid) : null;
  const online = Boolean(sdkStatus?.ready || sdkStatus?.connected);

  const guilds = user?.guilds ?? [];
  const owned = guilds.filter((guild) => guild.owner || (Number(guild.permissions) & 0x20) === 0x20);
  const tier = tierFor(stats.hours, TIME_TIERS, "hours");
  const next = nextTier(stats.hours, TIME_TIERS, "hours");
  const pct = next ? progressTo(stats.hours, next, "hours") : 100;
  const initial = (session.username || "?").trim().slice(0, 1).toUpperCase() || "?";
  const activeLabel =
    settings.activeAccountId && settings.activeAccountId !== session.uid ? settings.activeAccountId : "principal";

  return (
    <>
      <div className="dash-head">
        <div>
          <h1>Visão geral</h1>
          <p>Conta, servidores, badges e status das ferramentas num só lugar.</p>
        </div>
        <span className={`agent-chip${online ? " is-on" : ""}`}>
          <span className="agent-dot" />
          {online ? "agente conectado" : "agente offline"}
        </span>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <span className="stat-label">Servidores</span>
          <strong>{guilds.length}</strong>
          <span className="stat-sub">{owned.length} com permissão de admin</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Contas</span>
          <strong>{accountIds.length}</strong>
          <span className="stat-sub">vinculadas ao painel</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Horas jogadas</span>
          <strong>{stats.hours.toLocaleString("pt-BR")} h</strong>
          <span className="stat-sub">{tier?.label ?? "Sem badge ainda"}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Rich Presence</span>
          <strong className={presence.enabled ? "is-on" : undefined}>{presence.enabled ? "Ativo" : "Off"}</strong>
          <span className="stat-sub">
            {online ? "o serviço publica em segundos" : "serviço de presença offline"}
          </span>
        </div>
      </div>

      <div className="two-col">
        <div className="stack">
          <section className="card panel">
            <div className="panel-head panel-head-row">
              <div>
                <h2>Servidores ({guilds.length})</h2>
                <p>{owned.length} com permissão para configurar o bot.</p>
              </div>
              <Link className="btn btn-ghost btn-sm" href="/dashboard/tools/platform">
                Plataforma
              </Link>
            </div>

            <div className="guild-list">
              {guilds.slice(0, 8).map((guild) => (
                <div key={guild.id} className="guild-row">
                  {guild.icon ? (
                    <img
                      className="guild-icon"
                      src={`https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.png?size=64`}
                      alt=""
                    />
                  ) : (
                    <span className="guild-icon" aria-hidden="true">
                      {guild.name.slice(0, 1)}
                    </span>
                  )}
                  <span className="guild-name">{guild.name}</span>
                  {guild.owner ? <span className="pill">dono</span> : null}
                </div>
              ))}
              {guilds.length === 0 ? <p className="muted">Nenhum servidor retornado pelo escopo guilds.</p> : null}
            </div>
            {guilds.length > 8 ? <p className="muted small" style={{ marginTop: 10 }}>+{guilds.length - 8} outros servidores</p> : null}
          </section>

          <section className="card panel">
            <div className="panel-head">
              <h2>Atalhos</h2>
              <p>As ferramentas que você usa com mais frequência.</p>
            </div>
            <div className="shortcut-grid">
              <Link className="shortcut" href="/dashboard/tools/rpc">
                <span className="shortcut-icon">
                  <Icon name="presence" size={15} />
                </span>
                Rich Presence
              </Link>
              <Link className="shortcut" href="/dashboard/tools/badges">
                <span className="shortcut-icon">
                  <Icon name="badge" size={15} />
                </span>
                Badges
              </Link>
              <Link className="shortcut" href="/dashboard/tools/accounts">
                <span className="shortcut-icon">
                  <Icon name="users" size={15} />
                </span>
                Contas
              </Link>
              <Link className="shortcut" href="/dashboard/tools/platform">
                <span className="shortcut-icon">
                  <Icon name="server" size={15} />
                </span>
                Plataforma
              </Link>
            </div>
          </section>
        </div>

        <aside className="stack col-side">
          <section className="card panel">
            <div className="panel-head">
              <h2>Conta conectada</h2>
            </div>
            <div className="identity-row">
              {session.avatar ? (
                <img className="avatar" src={session.avatar} alt="" width={42} height={42} />
              ) : (
                <span className="avatar user-initial" aria-hidden="true">
                  {initial}
                </span>
              )}
              <div className="identity-meta">
                <strong>{session.username}</strong>
                <span>id {session.uid}</span>
              </div>
            </div>
            <div className="kv">
              <div>
                Plataforma
                <small>onde o app está conectado</small>
              </div>
              <span>{PLATFORM_LABEL[settings.platform] ?? settings.platform}</span>
            </div>
            <div className="kv">
              <div>
                Seleção ativa
                <small>compartilhada entre as ferramentas</small>
              </div>
              <span>{activeLabel}</span>
            </div>
            <div className="kv">
              <div>
                Agente local
                <small>{online ? "recebendo heartbeat" : "sem contato nos últimos 30s"}</small>
              </div>
              <span className={online ? "ok" : "muted"}>{online ? "● on" : "○ off"}</span>
            </div>
          </section>

          <section className="card panel">
            <div className="panel-head">
              <h2>Rich Presence</h2>
              <p>O que aparece no seu perfil.</p>
            </div>
            <div className="kv">
              <div>
                Estado
                <small>{presence.enabled ? presence.details || "—" : "desligado"}</small>
              </div>
              <span className={presence.enabled ? "ok" : "muted"}>{presence.enabled ? "● on" : "○ off"}</span>
            </div>
            <p className="muted small" style={{ margin: "4px 0 14px" }}>
              Última alteração: {new Date(presence.updatedAt).toLocaleString("pt-BR")}
            </p>
            <Link className="btn btn-primary btn-block" href="/dashboard/tools/rpc">
              Abrir editor de RPC
            </Link>
          </section>

          <section className="card panel">
            <div className="panel-head">
              <h2>Badge atual</h2>
              <p>Progresso de tempo jogado.</p>
            </div>
            <div className="metric-row">
              <span className={`badge-orb${tier ? "" : " is-empty"}`} aria-hidden="true">
                <BadgeIcon kind="time" size={20} />
              </span>
              <div>
                <div className="metric-tier">{tier?.label ?? "Sem badge ainda"}</div>
                <div className="metric-value">{stats.hours.toLocaleString("pt-BR")} h</div>
                <div className="metric-next">
                  {next ? `${next.label} · ${next.hours} h` : "Nível máximo"}
                </div>
              </div>
            </div>
            <div className="progress" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
              <span style={{ width: `${pct}%` }} />
            </div>
            <Link className="btn btn-ghost btn-block" style={{ marginTop: 12 }} href="/dashboard/tools/badges">
              Ver badges
            </Link>
          </section>
        </aside>
      </div>
    </>
  );
}
