import s from "./landing.module.css";

/* ------------------------------------------------------------------ */
/* Janela de produto do hero                                          */
/* ------------------------------------------------------------------ */

const NAV = [
  ["Visão geral", true],
  ["Rich Presence", false],
  ["Moderação", false],
  ["Tickets", false],
  ["Estatísticas", false],
  ["Badges", false],
] as const;

const SERVERS = [
  ["Comunidade Ada", "8.4k", "AD"],
  ["Estúdio Norte", "3.1k", "EN"],
  ["Clube do Byte", "1.2k", "CB"],
] as const;

export function AppWindow() {
  return (
    <div className={s.window}>
      <div className={s.windowBar}>
        <span className={s.dots}>
          <i />
          <i />
          <i />
        </span>
        <span className={s.addr}>ada.lat/dashboard</span>
        <span className={s.live}>
          <i />
          ao vivo
        </span>
      </div>

      <div className={s.windowBody}>
        <aside className={s.appSide}>
          <div className={s.appBrand}>
            <img src="/brand/mark.png" alt="" width={22} height={22} />
            <span>
              Ada<em>.</em>
            </span>
          </div>

          <span className={s.appGroup}>Presença</span>
          {NAV.map(([label, active]) => (
            <span key={label} className={`${s.appLink}${active ? ` ${s.appLinkOn}` : ""}`}>
              {label}
            </span>
          ))}

          <span className={s.appGroup}>Servidor</span>
          <span className={s.appLink}>Boas-vindas</span>
          <span className={s.appLink}>Registros</span>
          <span className={s.appLink}>Contas</span>
        </aside>

        <div className={s.appMain}>
          <div className={s.appTop}>
            <div>
              <span className={s.appCrumb}>Painel / Visão geral</span>
              <strong className={s.appTitle}>Comunidade Ada</strong>
            </div>
            <span className={s.agentOn}>
              <i />
              agente conectado
            </span>
          </div>

          <div className={s.statRow}>
            <div className={s.stat}>
              <span>Membros</span>
              <b>8.412</b>
              <em>+128 hoje</em>
            </div>
            <div className={s.stat}>
              <span>Mensagens / 7d</span>
              <b>92.6k</b>
              <em>+18% na semana</em>
            </div>
            <div className={s.stat}>
              <span>Em voz agora</span>
              <b>24</b>
              <em>3 salas ativas</em>
            </div>
          </div>

          <div className={s.appCols}>
            <div className={s.appCard}>
              <div className={s.appCardHead}>
                <span>Presença no perfil</span>
                <span className={s.appDot} />
              </div>
              <div className={s.presence}>
                <div className={s.presenceArt}>
                  <img src="/brand/face.png" alt="" />
                </div>
                <div className={s.presenceText}>
                  <b>Ada</b>
                  <span>Jogando · Painel do servidor</span>
                  <span>conectada há 12 min</span>
                </div>
              </div>
              <div className={s.appBars}>
                <i style={{ height: "42%" }} />
                <i style={{ height: "64%" }} />
                <i style={{ height: "51%" }} />
                <i style={{ height: "78%" }} />
                <i style={{ height: "69%" }} />
                <i style={{ height: "92%" }} />
                <i style={{ height: "84%" }} />
                <i style={{ height: "100%" }} />
              </div>
            </div>

            <div className={s.appCard}>
              <div className={s.appCardHead}>
                <span>Servidores</span>
                <span className={s.appCount}>3</span>
              </div>
              {SERVERS.map(([name, count, tag]) => (
                <div key={name} className={s.serverRow}>
                  <span className={s.serverTag}>{tag}</span>
                  <span className={s.serverName}>{name}</span>
                  <span className={s.serverCount}>{count}</span>
                </div>
              ))}
              <div className={s.appCardHead} style={{ marginTop: 14 }}>
                <span>Últimos eventos</span>
              </div>
              <ul className={s.eventList}>
                <li>
                  <i />
                  ticket #0412 aberto
                  <em>há 2 min</em>
                </li>
                <li>
                  <i />
                  anti-raid ativado
                  <em>há 18 min</em>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Mockups dos blocos de feature                                      */
/* ------------------------------------------------------------------ */

const RULES = [
  ["Banimentos em massa", "3 ações", true],
  ["Expulsões em massa", "5 ações", true],
  ["Exclusões de cargo", "2 ações", true],
  ["Webhooks", "3 ações", false],
  ["Adições de bot", "1 ação", true],
] as const;

export function ModerationMock() {
  return (
    <div className={s.mock}>
      <div className={s.mockHead}>
        <span className={s.mockTitle}>Anti-raid</span>
        <span className={s.mockPill}>proteção ativa</span>
      </div>
      <div className={s.ruleGrid}>
        {RULES.map(([label, limit, on]) => (
          <div key={label} className={s.rule}>
            <span className={s.ruleName}>{label}</span>
            <span className={s.ruleLimit}>{limit}</span>
            <span className={`${s.switch}${on ? ` ${s.switchOn}` : ""}`}>
              <i />
            </span>
          </div>
        ))}
      </div>
      <div className={s.mockFoot}>
        <span>
          <b>7</b> módulos
        </span>
        <span>
          <b>3</b> incidentes
        </span>
        <span className={s.okText}>confiável</span>
      </div>
    </div>
  );
}

const TICKETS = [
  ["#0412", "Sol", "Não consigo ver #mídia", "urgente"],
  ["#0411", "Jun", "Denúncia de spam", "alta"],
  ["#0409", "Kairo", "Premium não aplicado", "media"],
] as const;

export function TicketsMock() {
  return (
    <div className={s.mock}>
      <div className={s.mockHead}>
        <span className={s.mockTitle}>Tickets abertos</span>
        <span className={s.mockPill}>4 ativos</span>
      </div>
      <div className={s.ticketList}>
        {TICKETS.map(([id, who, subject, prio]) => (
          <div key={id} className={s.ticket}>
            <span className={s.ticketId}>{id}</span>
            <span className={s.ticketWho}>{who}</span>
            <span className={s.ticketSubject}>{subject}</span>
            <span className={`${s.prio} ${s[`prio_${prio}`]}`}>{prio}</span>
          </div>
        ))}
      </div>
      <div className={s.ticketFoot}>
        <span className={s.ticketChip}>painéis 2</span>
        <span className={s.ticketChip}>formulários 2</span>
        <span className={s.ticketChip}>transcript em HTML</span>
      </div>
    </div>
  );
}

export function StatsMock() {
  const bars = [38, 52, 44, 66, 58, 80, 72, 88, 76, 94, 86, 100];
  return (
    <div className={s.mock}>
      <div className={s.mockHead}>
        <span className={s.mockTitle}>Atividade da comunidade</span>
        <span className={s.monoTag}>últimos 12 dias</span>
      </div>
      <div className={s.bigStat}>
        <b>92.640</b>
        <span>mensagens</span>
        <em>+18%</em>
      </div>
      <div className={s.chart} aria-hidden="true">
        {bars.map((h, i) => (
          <i key={i} style={{ height: `${h}%` }} />
        ))}
      </div>
      <div className={s.chartLegend}>
        <span>mensagens</span>
        <span>voz</span>
        <span>entradas</span>
      </div>
    </div>
  );
}

export function PresenceMock() {
  return (
    <div className={s.mock}>
      <div className={s.mockHead}>
        <span className={s.mockTitle}>Rich Presence</span>
        <span className={s.mockPill}>ao vivo</span>
      </div>
      <div className={s.editor}>
        <label>
          <span>Jogo</span>
          <b>Painel do servidor</b>
        </label>
        <label>
          <span>Detalhes</span>
          <b>Configurando a comunidade</b>
        </label>
        <label>
          <span>Estado</span>
          <b>tickets · moderação · stats</b>
        </label>
        <label>
          <span>Botão</span>
          <b>abrir painel →</b>
        </label>
      </div>
      <div className={s.presence}>
        <div className={s.presenceArt}>
          <img src="/brand/face.png" alt="" />
        </div>
        <div className={s.presenceText}>
          <b>Ada</b>
          <span>Painel do servidor</span>
          <span>Configurando a comunidade</span>
        </div>
      </div>
    </div>
  );
}
