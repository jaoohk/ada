<p align="center">
  <img src="apps/web/public/brand/mark.png" width="104" alt="Ada" />
</p>

<h1 align="center">Ada</h1>

<p align="center">
  Painel + bot para comunidades no Discord: moderação, estatísticas e Rich Presence.<br/>
  Login com Discord, área protegida e ferramentas por conta.
</p>

<p align="center">
  <a href="https://ada-hq.vercel.app"><img alt="Deploy" src="https://img.shields.io/badge/deploy-ada--hq.vercel.app-2b42a8?style=flat-square&logo=vercel&logoColor=white"></a>
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-16-000?style=flat-square&logo=nextdotjs&logoColor=white">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-3178c6?style=flat-square&logo=typescript&logoColor=white">
  <img alt="discord.js" src="https://img.shields.io/badge/discord.js-14-5865f2?style=flat-square&logo=discord&logoColor=white">
  <img alt="Postgres" src="https://img.shields.io/badge/Postgres-Neon-00e599?style=flat-square&logo=postgresql&logoColor=white">
</p>

<p align="center">
  <img src="apps/web/public/brand/portrait.png" width="240" alt="Retrato da Ada em halftone azul" />
</p>

## O que é

Ada é um painel para servidores do Discord: você entra com o Discord, vê só os servidores em que
pode configurar algo e ajusta tudo pela interface — sem comando no chat. As mudanças chegam ao bot
em até 10 segundos, sem reiniciar nada.

A identidade visual é um retrato em clichê (halftone azul sobre papel), gerado por código a partir
das imagens originais em `apps/web/public/brand/src/`.

## Identidade visual

| Asset | Arquivo | Uso |
| --- | --- | --- |
| Ícone | `apps/web/public/brand/mark.png` | sidebar, header e ícone do app |
| Retrato | `apps/web/public/brand/portrait.png` | hero do site e dashboard |
| Fundo | `apps/web/public/brand/ada-bg-pixels.png` | fundo halftone das telas |
| Lockup | `apps/web/public/brand/logo.svg` | logo com wordmark (SVG) |
| Favicon | `apps/web/public/brand/face.png` | `app/icon.png` |
| Presence | `apps/web/public/brand/icon-1024.png` | imagem padrão da Rich Presence |

Tudo é regenerado por script:

```bash
cd apps/web
node scripts/mascot.mjs    # retrato, ícone, favicon e fundos
node scripts/lockup.mjs    # logo.svg
node scripts/hero-bg.mjs   # só os fundos
```

## Funcionalidades

- **Login com Discord** — OAuth2 com `state` + **PKCE (S256)** em cliente público, sem `client_secret`.
- **Sessão assinada** — cookie httpOnly com HMAC; o token do Discord nunca chega ao navegador.
- **Servidores** — lista apenas guilds com Administrador ou Gerenciar Servidor, conferido no servidor.
- **Convite mínimo** — o bot entra com 12 permissões (nunca Administrator).
- **Moderação por servidor** — anti-spam (menções, flood, repetição), anti-raid via audit log,
  age-gate, punições e canal de logs com seletores reais de canal e cargo.
- **Boas-vindas e auto-role** — mensagem de entrada e cargo automático.
- **Estatísticas** — XP/nível por membro e contadores diários.
- **Rich Presence** — editor com prévia, tipos (jogando/ouvindo/assistindo/competindo/personalizado),
  catálogo de jogos e três caminhos de publicação: companion local, RPC do navegador e Discord Social SDK.
- **Badges, plataforma e contas** — tiers de horas/jogos, Desktop/Web/Mobile por conta e até 25
  contas vinculadas sem trocar a sessão.

## Stack

| Camada | Escolha |
| --- | --- |
| Monorepo | npm workspaces (`apps/*`, `packages/*`) |
| App | Next.js 16 (App Router) · React 19 · TypeScript |
| Estilo | CSS próprio, sem framework (tema escuro + halftone) |
| Dados | Neon Postgres via `@neondatabase/serverless` + Drizzle ORM |
| Auth | Discord OAuth2 (PKCE) + sessão HMAC |
| Bot | discord.js v14 em processo longo (`apps/bot`) |
| Agente | Node puro, IPC do Discord (`\\?\pipe\discord-ipc-0`) |
| Presence | C++ com Discord Social SDK (`presence-service`) |
| Deploy | Vercel (`apps/web`) + VM com systemd (`ada-bot`) |

## Rodando local

```bash
git clone https://github.com/jaoohk/ada.git
cd ada
npm install
cp .env.example .env.local
npm run dev          # painel em http://localhost:3000
npm run bot          # bot (precisa de DISCORD_BOT_TOKEN)
```

Sem banco configurado o painel cai num store em arquivo (`.data/db.json`). Com `DATABASE_URL`, usa
Postgres.

### Variáveis

| Nome | Descrição |
| --- | --- |
| `DISCORD_CLIENT_ID` | Application ID do app no portal |
| `DISCORD_CLIENT_SECRET` | vazio quando o app é **Public Client** (PKCE) |
| `DISCORD_BOT_TOKEN` | token do bot (só no worker e nas rotas de admin) |
| `DISCORD_REDIRECT_URI` | `https://SEU_DOMINIO/api/auth/callback` |
| `SESSION_SECRET` | 32+ bytes aleatórios |
| `DATABASE_URL` | connection string do Neon (compartilhada entre painel e bot) |
| `SDK_SERVICE_URL` / `SDK_SERVICE_KEY` | opcional, para publicar presença pelo Social SDK |

### Comandos

| Comando | O que faz |
| --- | --- |
| `npm run dev` | painel em modo desenvolvimento |
| `npm run build` | build de produção do painel |
| `npm run typecheck` | TypeScript em todos os workspaces |
| `npm test` | testes (janela deslizante, XP, permissões) |
| `npm run db:generate` / `npm run db:push` | migrations Drizzle |
| `npm run bot` | bot em modo dev |
| `npm run agent` | companion de Rich Presence |

## Rich Presence

- **RPC local do Discord** — o painel fala WebSocket com `127.0.0.1:6463` e publica a atividade
  direto do navegador (Discord desktop na mesma máquina).
- **Discord Social SDK** — `presence-service/` mantém a sessão do SDK e publica a atividade sem
  precisar do Discord aberto. Configure `SDK_SERVICE_URL` e `SDK_SERVICE_KEY`.
- **Companion** — `npm run agent` lê a presença salva a cada 5 s e aplica via IPC.

## Estrutura

```
apps/
  web/              painel Next.js (Vercel)
  bot/              worker discord.js v14 (systemd na VM)
  agent/            companion de Rich Presence (Node, IPC)
packages/
  db/               schema Drizzle + client Neon compartilhado
presence-service/   serviço C++ do Discord Social SDK
docs/               plano da missão e deploy do bot
```

## Deploy

1. **Painel:** importe o repo na Vercel e defina o Root Directory como `apps/web`.
2. **Banco:** crie um Postgres (Neon) e use a mesma `DATABASE_URL` no painel e no bot.
3. **Bot:** na VM, rode `apps/bot/deploy/install.sh` (cria o serviço `ada-bot` no systemd).
4. No portal do Discord: adicione a Redirect URI, marque **Public Client** e ative os intents de
   membros e conteúdo de mensagens.

`GET /api/health` responde `{"ok":true,"db":"up","bot":"up"}` — devolve 503 quando o bot está fora
do ar há mais de 90 segundos.

## Notas e limites

- O bot precisa de processo longo: serverless não mantém o gateway do Discord.
- Configuração do painel chega ao bot por `guild_settings.config_version` (poll de 10 s).
- Tickets, estatísticas com gráficos no painel e CRUD de badges ainda estão no plano (`docs/PLANO.md`).
- O catálogo de jogos vem do Discord e não traz capas; a UI usa monogramas.

## Créditos

- Retrato: **Ada Lovelace** por A. E. Chalon (1840), domínio público.
- Pipeline de imagem: dithering ordenado (Bayer 8×8) e duotone em `apps/web/scripts/`.
- Sem afiliação com Discord Inc.
