import Link from "next/link";
import { requireSession } from "@/lib/session";
import { listManageableGuilds } from "@/lib/guild-access";
import { buildInviteUrl } from "@/lib/discord";

export const dynamic = "force-dynamic";

export default async function ServersPage() {
  const session = await requireSession("/dashboard/servers");
  const guilds = await listManageableGuilds(session.uid);

  return (
    <>
      <div className="dash-head">
        <div>
          <h1>Servidores</h1>
          <p>Apenas servidores em que você tem Administrador ou Gerenciar Servidor.</p>
        </div>
        <a className="btn btn-primary" href={buildInviteUrl()} target="_blank" rel="noreferrer">
          Adicionar a um servidor
        </a>
      </div>

      {guilds.length === 0 ? (
        <section className="card panel">
          <div className="panel-head">
            <h2>Nenhum servidor gerenciável</h2>
            <p>Você precisa ser administrador (ou ter Gerenciar Servidor) em pelo menos um servidor.</p>
          </div>
          <p className="muted small">
            Se o servidor não aparece, confirme se você entrou com a conta correta e se o app tem o escopo
            <code>guilds</code>.
          </p>
        </section>
      ) : (
        <div className="guild-list">
          {guilds.map((guild) => (
            <div key={guild.id} className="guild-row" style={{ padding: "12px 14px" }}>
              {guild.icon ? (
                <img
                  className="guild-icon"
                  src={`https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.png?size=64`}
                  alt=""
                  width={30}
                  height={30}
                />
              ) : (
                <span className="guild-icon">{guild.name.slice(0, 1).toUpperCase()}</span>
              )}

              <div style={{ display: "grid", minWidth: 0 }}>
                <span className="guild-name" style={{ fontWeight: 600 }}>
                  {guild.name}
                </span>
                <span className="muted small" style={{ margin: 0 }}>
                  {guild.botInstalled ? "bot instalado" : "bot não instalado"}
                </span>
              </div>

              {guild.botInstalled ? (
                <Link className="btn btn-ghost btn-sm" href={`/dashboard/servers/${guild.id}`}>
                  Abrir
                </Link>
              ) : (
                <a
                  className="btn btn-primary btn-sm"
                  href={buildInviteUrl(guild.id)}
                  target="_blank"
                  rel="noreferrer"
                >
                  Adicionar
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
