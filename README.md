<p align="center">
  <img src="public/brand/portrait.png" width="150" alt="Ada" />
</p>

<h1 align="center">Ada</h1>

<p align="center">
  Painel para comunidades no Discord: moderação, tickets, estatísticas e Rich Presence.<br/>
  Login com Discord, área protegida e ferramentas por conta.
</p>

<p align="center">
  <a href="https://ada-hq.vercel.app"><img alt="Deploy" src="https://img.shields.io/badge/deploy-ada--hq.vercel.app-2b42a8?style=flat-square&logo=vercel&logoColor=white"></a>
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-16-000?style=flat-square&logo=nextdotjs&logoColor=white">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-3178c6?style=flat-square&logo=typescript&logoColor=white">
  <img alt="Postgres" src="https://img.shields.io/badge/Postgres-Neon-00e599?style=flat-square&logo=postgresql&logoColor=white">
  <img alt="Discord" src="https://img.shields.io/badge/Discord-OAuth2%20%2B%20PKCE-5865f2?style=flat-square&logo=discord&logoColor=white">
</p>

![Landing da Ada](docs/screens/landing.jpg)

## O que é

Ada é um site de bot com dashboard: você entra com o Discord, vê só os servidores em que pode
configurar algo e ajusta tudo por ali — sem comando no chat. A identidade visual é um retrato em
clichê (halftone azul sobre papel), gerado por código a partir do próprio site.

## Telas

| Visão geral | Rich Presence |
| --- | --- |
| ![Dashboard](docs/screens/dashboard.jpg) | ![RPC](docs/screens/rpc.jpg) |

| Biblioteca de jogos | Badges |
| --- | --- |
| ![Biblioteca](docs/screens/library.jpg) | ![Badges](docs/screens/badges.jpg) |

## Funcionalidades

- **Login com Discord** — OAuth2 com `state` + **PKCE (S256)** em cliente público, sem `client_secret`.
- **Sessão assinada** — cookie httpOnly com HMAC; o token do Discord nunca chega ao navegador.
- **Rich Presence** — editor com prévia, catálogo de jogos e um companion local que aplica a
  atividade via IPC do Discord (o site não finge presença pelo servidor).
- **Biblioteca de jogos** — catálogo real de jogos detectáveis do Discord (25k+), com busca.
- **Badges** — tiers de tempo jogado e de jogos distintos, progresso e fila de envio.
- **Plataforma** — Desktop/Web/Mobile por conta, persistido.
- **Contas** — vinculação de mais de uma conta Discord sem trocar a sessão.

## Stack

| Camada | Escolha |
| --- | --- |
| App | Next.js 16 (App Router) · React 19 · TypeScript |
| Estilo | CSS próprio, sem framework (tema escuro + halftone) |
| Dados | Neon Postgres via `@neondatabase/serverless` (JSONB) |
| Auth | Discord OAuth2 (PKCE) + sessão HMAC |
| Agente | Node puro, IPC do Discord (`\\?\pipe\discord-ipc-0`) |
| Deploy | Vercel (`gru1`) |

## Rodando local

```bash
git clone https://github.com/jaoohk/ada.git
cd ada
npm install
cp .env.example .env.local   # preencha as variáveis
npm run dev
```

Sem banco configurado o app cai num store em arquivo (`.data/db.json`). Com `DATABASE_URL`, usa
Postgres.

### Variáveis

| Nome | Descrição |
| --- | --- |
| `DISCORD_CLIENT_ID` | Application ID do app no portal |
| `DISCORD_CLIENT_SECRET` | vazio quando o app é **Public Client** (PKCE) |
| `DISCORD_REDIRECT_URI` | `https://SEU_DOMINIO/api/auth/callback` |
| `SESSION_SECRET` | 32+ bytes aleatórios |
| `DATABASE_URL` | connection string do Neon (opcional no dev) |

### Agente de Rich Presence

```bash
RPC_TOKEN="token do painel" RPC_BASE="https://ada-hq.vercel.app" npm run agent
```

O agente lê a presença salva a cada 5 s, conecta no cliente do Discord como o **application id do
jogo escolhido** e aplica o `SET_ACTIVITY`. O dashboard mostra “Agente online” pelo heartbeat.

### Rich Presence sem companion

Dois caminhos alternativos, ambos opcionais:

- **RPC local do Discord** — o painel fala WebSocket com `127.0.0.1:6463` e publica a atividade
  direto do navegador (precisa do Discord desktop na mesma máquina).
- **Discord Social SDK** — `presence-service/` é um serviço C++ (Dockerfile incluso) que mantém a
  sessão do SDK e publica a atividade. Configure `SDK_SERVICE_URL` e `SDK_SERVICE_KEY` para o
  painel usar esse caminho; sem eles as rotas `/api/rpc/sdk/*` respondem como não configuradas.

## Estrutura

```
app/
  api/auth/          login, callback, sessão, logout
  api/rpc/           presença do usuário + endpoint do agente
  api/games/         catálogo de jogos detectáveis
  api/badges/        tiers, fila e script do console
  api/accounts/      contas vinculadas
  dashboard/         painel (visão geral, RPC, plataforma, badges, contas)
components/          UI compartilhada
lib/                 sessão, discord, store, badges, rate limit
companion/           agente IPC
scripts/             pipeline de imagem (halftone, lockup, hero)
public/brand/        retrato, ícone, lockup e fundos
```

## Deploy

1. Importe o repo na Vercel.
2. Crie um Postgres (Neon) e conecte ao projeto — `DATABASE_URL` entra sozinho.
3. Configure `SESSION_SECRET`, `DISCORD_CLIENT_ID` e `DISCORD_REDIRECT_URI`.
4. No portal do Discord: adicione a Redirect URI e marque **Public Client**.
5. Deploy.

`GET /api/health` responde `{"ok":true,"db":"up","driver":"postgres"}`.

## Notas e limites

- O **Rich Presence** depende do companion rodando na máquina com o Discord aberto; nenhum site
  consegue setar presença de outra pessoa por HTTP.
- O **envio de horas** das badges acontece no console do Discord (script gerado no painel), porque
  a telemetria precisa do token de analytics do próprio cliente.
- O catálogo de jogos vem do Discord e não traz capas; a UI usa monogramas.

## Créditos

- Retrato: **Ada Lovelace** por A. E. Chalon (1840), domínio público.
- Pipeline de imagem: dithering ordenado (Bayer 8×8) e duotone em `scripts/halftone.mjs`.
- Sem afiliação com Discord Inc.

