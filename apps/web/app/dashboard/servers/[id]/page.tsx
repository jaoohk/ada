import Link from "next/link";
import { eq } from "drizzle-orm";
import { createDb, guildSettings, guilds as guildsTable } from "@ada/db";
import { requireGuildAccess } from "@/lib/guild-access";
import { buildInviteUrl } from "@/lib/discord";

export const dynamic = "force-dynamic";

export default async function GuildDashboard({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await requireGuildAccess(id);

  if (!access.ok) {
    return (
      <section className="card panel">
        <div className="panel-head">
          <h2>{access.status === 401 ? "Entre para continuar" : "Sem permissão"}</h2>
          <p>
            {access.status === 401
              ? "Sua sessão expirou. Entre novamente com o Discord."
              : "Você não tem Administrador nem Gerenciar Servidor neste servidor."}
          </p>
        </div>
        <Link className="btn btn-ghost" href="/dashboard/servers">
          Voltar para servidores
        </Link>
      </section>
    );
  }

  const guild = access.guild;

  let settings: { updatedAt: Date; configVersion: number } | null = null;
  try {
    const [row] = await createDb()
      .select({ updatedAt: guildSettings.updatedAt, configVersion: guildSettings.configVersion })
      .from(guildSettings)
      .where(eq(guildSettings.guildId, guild.id))
      .limit(1);
    settings = row ?? null;
  } catch {
    settings = null;
  }

  let registered: { memberCount: number; botAddedAt: Date } | null = null;
  try {
    const [row] = await createDb()
      .select({ memberCount: guildsTable.memberCount, botAddedAt: guildsTable.botAddedAt })
      .from(guildsTable)
      .where(eq(guildsTable.id, guild.id))
      .limit(1);
    registered = row ?? null;
  } catch {
    registered = null;
  }

  return (
    <>
      <div className="dash-head">
        <div>
          <h1>{guild.name}</h1>
          <p>Configuração do servidor na Ada.</p>
        </div>
        <Link className="btn btn-ghost" href="/dashboard/servers">
          Trocar servidor
        </Link>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <span className="stat-label">Bot</span>
          <strong className={guild.botInstalled ? "is-on" : undefined}>
            {guild.botInstalled ? "Instalado" : "Ausente"}
          </strong>
          <span className="stat-sub">
            {guild.botInstalled ? "eventos chegando" : "adicione para ativar as ferramentas"}
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Membros</span>
          <strong>{registered?.memberCount ?? "—"}</strong>
          <span className="stat-sub">contagem do gateway</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Configuração</span>
          <strong>v{settings?.configVersion ?? 0}</strong>
          <span className="stat-sub">
            {settings ? `atualizada ${new Date(settings.updatedAt).toLocaleString("pt-BR")}` : "nunca salva"}
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Seu acesso</span>
          <strong>{guild.owner ? "Dono" : "Gerenciar"}</strong>
          <span className="stat-sub">permissão verificada no servidor</span>
        </div>
      </div>

      {guild.botInstalled ? (
        <section className="card panel">
          <div className="panel-head">
            <h2>Ferramentas</h2>
            <p>Configurações aplicadas pelo bot neste servidor.</p>
          </div>
          <div className="tool-links">
            <Link className="tool-link" href={`/dashboard/servers/${guild.id}/moderation`}>
              <span className="tool-link-title">Moderação</span>
              <span className="tool-link-sub">anti-spam, anti-raid e age-gate</span>
            </Link>
            <span className="tool-link is-disabled">
              <span className="tool-link-title">Tickets</span>
              <span className="tool-link-sub">em breve</span>
            </span>
            <span className="tool-link is-disabled">
              <span className="tool-link-title">Estatísticas</span>
              <span className="tool-link-sub">em breve</span>
            </span>
            <span className="tool-link is-disabled">
              <span className="tool-link-title">Boas-vindas</span>
              <span className="tool-link-sub">em breve</span>
            </span>
          </div>
        </section>
      ) : (
        <section className="card panel">
          <div className="panel-head">
            <h2>Adicionar a Ada</h2>
            <p>O bot precisa estar no servidor para responder a eventos e aplicar configurações.</p>
          </div>
          <a className="btn btn-primary" href={buildInviteUrl(guild.id)} target="_blank" rel="noreferrer">
            Adicionar ao servidor
          </a>
        </section>
      )}
    </>
  );
}
