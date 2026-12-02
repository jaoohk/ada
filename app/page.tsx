import Link from "next/link";
import { botInviteUrl } from "@/lib/discord";
import { Icon } from "@/components/landing/icons";
import {
  AppWindow,
  ModerationMock,
  PresenceMock,
  StatsMock,
  TicketsMock,
} from "@/components/landing/mockups";
import styles from "@/components/landing/landing.module.css";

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

const RESOURCES: Array<{ icon: Parameters<typeof Icon>[0]["name"]; title: string; desc: string }> = [
  { icon: "presence", title: "Rich Presence", desc: "Jogo, detalhes, imagens e botão no seu perfil, aplicados na hora." },
  { icon: "shield", title: "Anti-spam", desc: "Limites de menções e punições automáticas por servidor." },
  { icon: "bolt", title: "Anti-raid", desc: "Age-gate e proteção contra entrada e ação em massa." },
  { icon: "ticket", title: "Tickets", desc: "Painel com botão, categoria privada e transcript em HTML." },
  { icon: "chart", title: "Estatísticas", desc: "Membros, mensagens e voz em gráficos por período." },
  { icon: "trophy", title: "Leaderboards", desc: "Ranking de atividade da comunidade em tempo real." },
  { icon: "badge", title: "Badges", desc: "Conquistas e insígnias de progresso para os membros." },
  { icon: "users", title: "Contas", desc: "Várias contas conectadas e gerenciadas no mesmo painel." },
  { icon: "server", title: "Plataforma", desc: "Status do bot e configuração do aplicativo Discord." },
  { icon: "lock", title: "Login OAuth2", desc: "Fluxo com PKCE e cookie de sessão assinado." },
  { icon: "spark", title: "Painel único", desc: "Tudo configurado sem comando no chat." },
  { icon: "cursor", title: "Agente local", desc: "Aplica a presença direto no seu cliente, sob seu controle." },
];

const FAQ = [
  {
    q: "Como adiciono a Ada no meu servidor?",
    a: "Clique em “Adicionar ao servidor”, escolha a comunidade e autorize as permissões que o painel pede. Depois entre com o Discord para abrir a dashboard e configurar cada ferramenta.",
  },
  {
    q: "Preciso pagar para começar?",
    a: "Não. O painel é aberto: você conecta a conta, escolhe o servidor em que tem permissão e configura moderação, tickets, estatísticas e presença sem plano pago.",
  },
  {
    q: "O que a Ada acessa da minha conta?",
    a: "Somente o necessário para listar seus servidores e a sua presença. O login usa OAuth2 com PKCE; o token fica na sessão assinada e nunca é exposto no cliente.",
  },
  {
    q: "Preciso deixar o computador ligado?",
    a: "Para a parte de Rich Presence, sim: um agente local aplica a presença no seu cliente. As demais ferramentas do painel rodam no servidor e seguem funcionando sem o agente.",
  },
  {
    q: "Onde acompanho o status?",
    a: "O endpoint /api/health mostra se o banco e a aplicação estão de pé. Se algo cair, ele responde 503 e o painel avisa no topo.",
  },
];

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function Home({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const error = typeof params.oauth_error === "string" ? params.oauth_error : "";
  const invite = botInviteUrl();

  return (
    <>
      <div className={styles.bg} aria-hidden="true" />
      <header className="nav">
        <div className="container nav-inner">
          <Link className="brand" href="/">
            <img className="brand-mark" src="/brand/mark.png" alt="" width={34} height={34} />
            <span>
              Ada<span className="brand-dot">.</span>
            </span>
          </Link>
          <nav className="nav-links">
            <a href="#recursos">Recursos</a>
            <a href="#ferramentas">Ferramentas</a>
            <a href="#duvidas">Dúvidas</a>
            <Link href="/dashboard">Dashboard</Link>
          </nav>
          <Link className="btn btn-primary" href="/api/auth/login?next=/dashboard">
            Entrar com Discord
          </Link>
        </div>
      </header>

      <main className={styles.page}>
        <section className={styles.hero}>
          <div className={styles.heroGlow} aria-hidden="true" />
          <div className={styles.heroInner}>
            <span className={styles.eyebrow}>
              <i />
              Painel para comunidades no Discord
            </span>
            <h1 className={styles.heroTitle}>
              Sua comunidade,
              <em>do seu jeito.</em>
            </h1>
            <p className={styles.heroLead}>
              A Ada cuida da sua comunidade: moderação, tickets, boas-vindas e estatísticas, com Rich Presence e
              ferramentas de personalização num painel só. Entre com o Discord e comece em segundos.
            </p>

            {error ? (
              <div className="banner" role="alert">
                <span aria-hidden="true">!</span>
                <div>
                  <strong>Login não concluído.</strong>
                  <div>{ERROR_MESSAGES[error] ?? `O Discord devolveu o erro “${error}”.`}</div>
                </div>
              </div>
            ) : null}

            <div className={styles.heroActions}>
              <Link className="btn btn-primary" href="/api/auth/login?next=/dashboard">
                Entrar com Discord
              </Link>
              <a className="btn btn-ghost" href={invite} target="_blank" rel="noreferrer">
                Adicionar ao servidor
              </a>
              {process.env.NODE_ENV !== "production" ? (
                <Link className="btn btn-ghost" href="/api/auth/dev-login?next=/dashboard">
                  Ver dashboard (demo)
                </Link>
              ) : null}
            </div>
            <div className={styles.heroNote}>login com Discord · sem comando no chat · sem plano pago</div>
          </div>

          <div className={styles.appWrap}>
            <AppWindow />
          </div>
        </section>

        <section className={styles.section} id="ferramentas">
          <div className="container">
            <div className={styles.sectionHead}>
              <span className={styles.sectionEyebrow}>Tudo em um só lugar</span>
              <h2 className={styles.sectionTitle}>
                Tudo para o seu servidor.
                <br />
                <em>Em uma só Ada.</em>
              </h2>
              <p className={styles.sectionLead}>
                As ferramentas que a sua comunidade usa de verdade, configuradas num painel que fala Discord:
                você define a regra, a Ada aplica.
              </p>
            </div>

            <article className={styles.split}>
              <div className={styles.splitText}>
                <span className={styles.sectionEyebrow}>Proteção</span>
                <h3>Moderação e anti-raid sem planilha</h3>
                <p>
                  Limites de menções, anti-spam, age-gate e punições por servidor. Cada ação destrutiva tem um
                  teto, e quem passar dele responde.
                </p>
                <ul className={styles.featureList}>
                  <li>
                    <span className={styles.featureCheck}>
                      <Icon name="shield" size={11} />
                    </span>
                    Regras por servidor, não configuração global
                  </li>
                  <li>
                    <span className={styles.featureCheck}>
                      <Icon name="bolt" size={11} />
                    </span>
                    Resposta automática e registro no canal da staff
                  </li>
                  <li>
                    <span className={styles.featureCheck}>
                      <Icon name="lock" size={11} />
                    </span>
                    Age-gate para segurar contas novas
                  </li>
                </ul>
              </div>
              <div className={styles.splitArt}>
                <span className={styles.artGlow} aria-hidden="true" />
                <ModerationMock />
              </div>
            </article>

            <article className={`${styles.split} ${styles.splitReverse}`}>
              <div className={styles.splitText}>
                <span className={styles.sectionEyebrow}>Atendimento</span>
                <h3>Tickets com painel, formulário e histórico</h3>
                <p>
                  O membro clica no botão, escolhe o assunto e o ticket abre num canal privado com a equipe —
                  cada atendimento com transcript em HTML e log no canal da staff.
                </p>
                <ul className={styles.featureList}>
                  <li>
                    <span className={styles.featureCheck}>
                      <Icon name="ticket" size={11} />
                    </span>
                    Categoria privada por ticket
                  </li>
                  <li>
                    <span className={styles.featureCheck}>
                      <Icon name="users" size={11} />
                    </span>
                    Fila com prioridade e responsável
                  </li>
                  <li>
                    <span className={styles.featureCheck}>
                      <Icon name="spark" size={11} />
                    </span>
                    Transcript e log sem trabalho manual
                  </li>
                </ul>
              </div>
              <div className={styles.splitArt}>
                <span className={styles.artGlow} aria-hidden="true" />
                <TicketsMock />
              </div>
            </article>

            <article className={styles.split}>
              <div className={styles.splitText}>
                <span className={styles.sectionEyebrow}>Presença</span>
                <h3>Rich Presence aplicado na hora</h3>
                <p>
                  Escolha jogo, detalhes, imagens e botão no editor e veja a prévia antes de publicar. O agente
                  local aplica no seu cliente sem reiniciar nada.
                </p>
                <ul className={styles.featureList}>
                  <li>
                    <span className={styles.featureCheck}>
                      <Icon name="presence" size={11} />
                    </span>
                    Prévia fiel antes de aplicar
                  </li>
                  <li>
                    <span className={styles.featureCheck}>
                      <Icon name="cursor" size={11} />
                    </span>
                    Agente local com token do painel
                  </li>
                  <li>
                    <span className={styles.featureCheck}>
                      <Icon name="badge" size={11} />
                    </span>
                    Biblioteca de jogos pronta para escolher
                  </li>
                </ul>
              </div>
              <div className={styles.splitArt}>
                <span className={styles.artGlow} aria-hidden="true" />
                <PresenceMock />
              </div>
            </article>

            <article className={`${styles.split} ${styles.splitReverse}`}>
              <div className={styles.splitText}>
                <span className={styles.sectionEyebrow}>Acompanhamento</span>
                <h3>Estatísticas que viram decisão</h3>
                <p>
                  Membros, mensagens e voz ao longo do tempo, com ranking da comunidade e leitura por período.
                  Suficiente para saber o que está funcionando.
                </p>
                <ul className={styles.featureList}>
                  <li>
                    <span className={styles.featureCheck}>
                      <Icon name="chart" size={11} />
                    </span>
                    Série histórica por período
                  </li>
                  <li>
                    <span className={styles.featureCheck}>
                      <Icon name="trophy" size={11} />
                    </span>
                    Leaderboard de atividade
                  </li>
                  <li>
                    <span className={styles.featureCheck}>
                      <Icon name="server" size={11} />
                    </span>
                    Visão por servidor e por canal
                  </li>
                </ul>
              </div>
              <div className={styles.splitArt}>
                <span className={styles.artGlow} aria-hidden="true" />
                <StatsMock />
              </div>
            </article>
          </div>
        </section>

        <section className={styles.section} id="recursos">
          <div className="container">
            <div className={`${styles.sectionHead} ${styles.sectionHeadCenter}`}>
              <span className={styles.sectionEyebrow}>Recursos</span>
              <h2 className={styles.sectionTitle}>Inúmeros outros recursos</h2>
              <p className={styles.sectionLead}>
                As peças do dia a dia, da organização à personalização, prontas para ligar no painel.
              </p>
            </div>
            <div className={styles.resourceGrid}>
              {RESOURCES.map((item) => (
                <article key={item.title} className={styles.resource}>
                  <span className={styles.resourceIcon}>
                    <Icon name={item.icon} size={17} />
                  </span>
                  <h3 className={styles.resourceTitle}>{item.title}</h3>
                  <p className={styles.resourceDesc}>{item.desc}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className={styles.section} id="duvidas">
          <div className="container">
            <div className={`${styles.sectionHead} ${styles.sectionHeadCenter}`}>
              <span className={styles.sectionEyebrow}>Dúvidas</span>
              <h2 className={styles.sectionTitle}>Perguntas frequentes</h2>
              <p className={styles.sectionLead}>Antes de começar, o essencial.</p>
            </div>

            <div className={styles.faq}>
              {FAQ.map((item) => (
                <details key={item.q} className={styles.faqItem}>
                  <summary className={styles.faqQ}>
                    {item.q}
                    <span className={styles.faqIcon} aria-hidden="true">
                      +
                    </span>
                  </summary>
                  <p className={styles.faqA}>{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className={styles.cta}>
          <div className="container">
            <div className={styles.ctaInner}>
              <h2 className={styles.ctaTitle}>
                Pronto para deixar a comunidade
                <br />
                <em>no seu jeito?</em>
              </h2>
              <p className={styles.ctaLead}>
                Conecte o Discord, escolha o servidor e configure a primeira ferramenta. Leva menos de um minuto.
              </p>
              <div className={styles.ctaActions}>
                <Link className="btn btn-primary" href="/api/auth/login?next=/dashboard">
                  Entrar com Discord
                </Link>
                <a className="btn btn-ghost" href={invite} target="_blank" rel="noreferrer">
                  Adicionar ao servidor
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className={styles.foot}>
        <div className="container">
          <div className={styles.footGrid}>
            <div className={styles.footBrand}>
              <Link className="brand" href="/">
                <img className="brand-mark" src="/brand/mark.png" alt="" width={32} height={32} />
                <span>
                  Ada<span className="brand-dot">.</span>
                </span>
              </Link>
              <p>Painel de comunidade para Discord: moderação, tickets, estatísticas e presença num só lugar.</p>
            </div>

            <div className={styles.footCol}>
              <h4>Produto</h4>
              <a href="#ferramentas">Moderação</a>
              <a href="#ferramentas">Tickets</a>
              <a href="#ferramentas">Rich Presence</a>
              <a href="#recursos">Recursos</a>
            </div>

            <div className={styles.footCol}>
              <h4>Comece por aqui</h4>
              <Link href="/api/auth/login?next=/dashboard">Entrar com Discord</Link>
              <a href={invite} target="_blank" rel="noreferrer">
                Adicionar ao servidor
              </a>
              <Link href="/dashboard">Abrir dashboard</Link>
            </div>

            <div className={styles.footCol}>
              <h4>Plataforma</h4>
              <a href="/api/health">Status do serviço</a>
              <a href="#duvidas">Dúvidas</a>
              <Link href="/dashboard">Painel</Link>
            </div>
          </div>

          <div className={styles.footBottom}>
            <span>Ada — feita para comunidades no Discord. Sem afiliação com Discord Inc.</span>
            <span>Discord · Rich Presence · painel do servidor</span>
          </div>
        </div>
      </footer>
    </>
  );
}
