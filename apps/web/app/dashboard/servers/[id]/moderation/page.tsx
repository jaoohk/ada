import Link from "next/link";
import { ModerationForm } from "./moderation-form";
import { requireGuildAccess } from "@/lib/guild-access";

export const dynamic = "force-dynamic";

export default async function ModerationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await requireGuildAccess(id);

  if (!access.ok) {
    return (
      <section className="card panel">
        <div className="panel-head">
          <h2>Sem acesso</h2>
          <p>{access.status === 401 ? "Entre novamente com o Discord." : "Você não gerencia este servidor."}</p>
        </div>
        <Link className="btn btn-ghost" href="/dashboard/servers">
          Voltar para servidores
        </Link>
      </section>
    );
  }

  return <ModerationForm guildId={id} guildName={access.guild.name} />;
}
