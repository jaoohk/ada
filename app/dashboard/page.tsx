import Link from "next/link";
import { requireSession } from "@/lib/session";
import { getPresence, getUser } from "@/lib/store";

export default async function DashboardPage() {
  const session = await requireSession("/dashboard");
  const [user, presence] = await Promise.all([getUser(session.uid), getPresence(session.uid)]);
  const guilds = user?.guilds ?? [];
  const owned = guilds.filter((g) => g.owner || (Number(g.permissions) & 0x20) === 0x20);

  return (
    <>
      <div className="dash-head">
        <div>
          <h1>Visão geral</h1>
          <p>Conta conectada, servidores com permissão de administrador e status das ferramentas.</p>
        </div>
      </div>

      <div className="two-col">
        <section className="card panel">
          <div className="panel-head">
            <h2>Servidores ({guilds.length})</h2>
            <p>{owned.length} com permissão para configurar o bot.</p>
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
        </section>

        <section className="card panel">
          <div className="panel-head">
            <h2>Ferramentas</h2>
            <p>Estado atual do editor de Rich Presence.</p>
          </div>

          <div className="kv">
            <div>
              <div>Rich Presence</div>
              <small>{presence.enabled ? "ativo — agente pode aplicar" : "desligado"}</small>
            </div>
            <span className={presence.enabled ? "ok" : "muted"}>{presence.enabled ? "● on" : "○ off"}</span>
          </div>

          <p className="muted" style={{ marginBottom: 16 }}>
            Última alteração: {new Date(presence.updatedAt).toLocaleString("pt-BR")}
          </p>

          <div className="panel-foot">
            <Link className="btn btn-primary btn-block" href="/dashboard/tools/rpc">
              Abrir editor de RPC
            </Link>
          </div>
        </section>
      </div>
    </>
  );
}
