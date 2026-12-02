import Link from "next/link";
import { botInviteUrl } from "@/lib/discord";
import { AdaPortrait } from "@/components/ada-portrait";

const ERROR_MESSAGES: Record<string, string> = {
  access_denied: "Você cancelou a autorização no Discord. Nada foi acessado — clique em “Entrar com Discord” para tentar de novo.",
  authorization_denied: "A autorização foi negada no Discord. Clique em “Entrar com Discord” para tentar de novo.",
  invalid_state:
    "A sessão de login expirou (state inválido). Isso acontece se você demorar na tela do Discord ou se o cookie foi bloqueado.",
  missing_code: "O Discord não devolveu o código de autorização. Tente novamente.",
  callback_failed:
    "Não consegui trocar o código pelo token. Confira o Client ID e a Redirect URI no portal do Discord.",
  not_configured:
    "O login ainda não está configurado: defina DISCORD_CLIENT_ID na Vercel e faça um novo deploy.",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function Home({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const error = typeof params.oauth_error === "string" ? params.oauth_error : "";

  return (
    <>
      <div className="ada-bg" aria-hidden="true" />
      <header className="nav">
        <div className="container nav-inner">
          <Link className="brand" href="/">
            <img className="brand-mark" src="/brand/mark.png" alt="" width={34} height={34} />
            <span>
              Ada<span className="brand-dot">.</span>
            </span>
          </Link>
          <nav className="nav-links">
            <a href="#ferramentas">Ferramentas</a>
            <a href="#como-funciona">Como funciona</a>
            <Link href="/dashboard">Dashboard</Link>
          </nav>
          <Link className="btn btn-primary" href="/api/auth/login?next=/dashboard">
            Entrar com Discord
          </Link>
        </div>
      </header>

      <main>
        <section className="hero container">
          <AdaPortrait variant="plate" />
          <span className="pill">● Painel para comunidades no Discord</span>
          <h1>
            Sua comunidade, <em>do seu jeito</em>.
          </h1>
          <p>
            A Ada cuida da sua comunidade: moderação, tickets, boas-vindas e estatísticas, com Rich Presence e
            ferramentas de personalização num painel só. Entre com o Discord e comece em segundos.
          </p>

          {error ? (
            <div className="banner" role="alert">
              <span aria-hidden>⚠️</span>
              <div>
                <strong>Login não concluído.</strong>
                <div>{ERROR_MESSAGES[error] ?? `O Discord devolveu o erro “${error}”.`}</div>
              </div>
            </div>
          ) : null}

          <div className="hero-actions">
            <Link className="btn btn-primary" href="/api/auth/login?next=/dashboard">
              Entrar com Discord
            </Link>
            <a className="btn btn-ghost" href={botInviteUrl()} target="_blank" rel="noreferrer">
              Adicionar ao servidor
            </a>
            {process.env.NODE_ENV !== "production" ? (
              <Link className="btn btn-ghost" href="/api/auth/dev-login?next=/dashboard">
                Ver dashboard (demo local)
              </Link>
            ) : null}
          </div>
        </section>

        <section className="container" id="ferramentas">
          <div className="section-title">
            <h2>O que a Ada faz</h2>
            <span>tudo no mesmo painel</span>
          </div>
          <div className="grid">
            <article className="card">
              <div className="card-icon">🎛️</div>
              <h3>Rich Presence (RPC)</h3>
              <p>
                Configure o que aparece no seu perfil: jogo, detalhes, imagens e botão. Aplica na hora, sem sair
                do Discord.
              </p>
            </article>
            <article className="card">
              <div className="card-icon">🛡️</div>
              <h3>Moderação e anti-raid</h3>
              <p>
                Limites de menções, anti-spam, age-gate e punições por servidor. Você define a regra, a Ada
                aplica.
              </p>
            </article>
            <article className="card">
              <div className="card-icon">🎫</div>
              <h3>Tickets</h3>
              <p>
                Painel com botão, categoria privada por ticket, transcript em HTML e log no canal da staff.
              </p>
            </article>
            <article className="card">
              <div className="card-icon">📊</div>
              <h3>Stats e leaderboards</h3>
              <p>
                Membros, mensagens e voz em um só lugar, com ranking do servidor em tempo real.
              </p>
            </article>
          </div>
        </section>

        <section className="container" id="como-funciona">
          <div className="section-title">
            <h2>Como funciona</h2>
            <span>do login ao primeiro ajuste</span>
          </div>
          <div className="grid">
            <article className="card">
              <h3>1. Entre com Discord</h3>
              <p>
                Um clique para conectar sua conta. A Ada pede só o necessário para ver seus servidores e a sua
                presença — nada além disso.
              </p>
            </article>
            <article className="card">
              <h3>2. Escolha o servidor</h3>
              <p>
                Você vê apenas os servidores em que pode configurar alguma coisa. Sem lista infinita e sem
                permissão sobrando.
              </p>
            </article>
            <article className="card">
              <h3>3. Ajuste e pronto</h3>
              <p>
                Ative moderação, tickets e Rich Presence no painel. As mudanças valem na hora, sem reiniciar o
                bot e sem comando no chat.
              </p>
            </article>
            <article className="card">
              <h3>4. Acompanhe</h3>
              <p>
                Estatísticas de membros, mensagens e voz em um só lugar, com a presença do servidor sempre à
                vista.
              </p>
            </article>
          </div>
        </section>
      </main>

      <footer className="container">
        <span>Ada — feita para comunidades no Discord. Sem afiliação com Discord Inc.</span>
        <span>Discord · Rich Presence · painel do servidor</span>
      </footer>
    </>
  );
}

