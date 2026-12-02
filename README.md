<p align="center">
  <img src="public/brand/portrait.png" width="150" alt="Ada" />
</p>

<h1 align="center">Ada</h1>

<p align="center">
  Painel para comunidades no Discord: moderaÃ§Ã£o, tickets, estatÃ­sticas e Rich Presence.<br/>
  Login com Discord, Ã¡rea protegida e ferramentas por conta.
</p>

<p align="center">
  <a href="https://ada-hq.vercel.app"><img alt="Deploy" src="https://img.shields.io/badge/deploy-ada--hq.vercel.app-2b42a8?style=flat-square&logo=vercel&logoColor=white"></a>
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-16-000?style=flat-square&logo=nextdotjs&logoColor=white">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-3178c6?style=flat-square&logo=typescript&logoColor=white">
  <img alt="Postgres" src="https://img.shields.io/badge/Postgres-Neon-00e599?style=flat-square&logo=postgresql&logoColor=white">
  <img alt="Discord" src="https://img.shields.io/badge/Discord-OAuth2%20%2B%20PKCE-5865f2?style=flat-square&logo=discord&logoColor=white">
</p>

![Landing da Ada](docs/screens/landing.jpg)

## O que Ã©

Ada Ã© um site de bot com dashboard: vocÃª entra com o Discord, vÃª sÃ³ os servidores em que pode
configurar algo e ajusta tudo por ali â€” sem comando no chat. A identidade visual Ã© um retrato em
clichÃª (halftone azul sobre papel), gerado por cÃ³digo a partir do prÃ³prio site.

## Telas

| VisÃ£o geral | Rich Presence |
| --- | --- |
| ![Dashboard](docs/screens/dashboard.jpg) | ![RPC](docs/screens/rpc.jpg) |

| Biblioteca de jogos | Badges |
| --- | --- |
| ![Biblioteca](docs/screens/library.jpg) | ![Badges](docs/screens/badges.jpg) |

## Funcionalidades

- **Login com Discord** â€” OAuth2 com `state` + **PKCE (S256)** em cliente pÃºblico, sem `client_secret`.
- **SessÃ£o assinada** â€” cookie httpOnly com HMAC; o token do Discord nunca chega ao navegador.
- **Rich Presence** â€” editor com prÃ©via, catÃ¡logo de jogos e um companion local que aplica a
  atividade via IPC do Discord (o site nÃ£o finge presenÃ§a pelo servidor).
- **Biblioteca de jogos** â€” catÃ¡logo real de jogos detectÃ¡veis do Discord (25k+), com busca.
- **Badges** â€” tiers de tempo jogado e de jogos distintos, progresso e fila de envio.
- **Plataforma** â€” Desktop/Web/Mobile por conta, persistido.
- **Contas** â€” vinculaÃ§Ã£o de mais de uma conta Discord sem trocar a sessÃ£o.

## Stack

| Camada | Escolha |
| --- | --- |
| App | Next.js 16 (App Router) Â· React 19 Â· TypeScript |
| Estilo | CSS prÃ³prio, sem framework (tema escuro + halftone) |
| Dados | Neon Postgres via `@neondatabase/serverless` (JSONB) |
| Auth | Discord OAuth2 (PKCE) + sessÃ£o HMAC |
| Agente | Node puro, IPC do Discord (`\\?\pipe\discord-ipc-0`) |
| Deploy | Vercel (`gru1`) |

## Rodando local

```bash
git clone https://github.com/jaoohk/ada.git
cd ada
npm install
cp .env.example .env.local   # preencha as variÃ¡veis
npm run dev
```

Sem banco configurado o app cai num store em arquivo (`.data/db.json`). Com `DATABASE_URL`, usa
Postgres.

### VariÃ¡veis

| Nome | DescriÃ§Ã£o |
| --- | --- |
| `DISCORD_CLIENT_ID` | Application ID do app no portal |
| `DISCORD_CLIENT_SECRET` | vazio quando o app Ã© **Public Client** (PKCE) |
| `DISCORD_REDIRECT_URI` | `https://SEU_DOMINIO/api/auth/callback` |
| `SESSION_SECRET` | 32+ bytes aleatÃ³rios |
| `DATABASE_URL` | connection string do Neon (opcional no dev) |

### Agente de Rich Presence

```bash
RPC_TOKEN="token do painel" RPC_BASE="https://ada-hq.vercel.app" npm run agent
```

O agente lÃª a presenÃ§a salva a cada 5 s, conecta no cliente do Discord como o **application id do
jogo escolhido** e aplica o `SET_ACTIVITY`. O dashboard mostra â€œAgente onlineâ€ pelo heartbeat.

## Estrutura

```
app/
  api/auth/          login, callback, sessÃ£o, logout
  api/rpc/           presenÃ§a do usuÃ¡rio + endpoint do agente
  api/games/         catÃ¡logo de jogos detectÃ¡veis
  api/badges/        tiers, fila e script do console
  api/accounts/      contas vinculadas
  dashboard/         painel (visÃ£o geral, RPC, plataforma, badges, contas)
components/          UI compartilhada
lib/                 sessÃ£o, discord, store, badges, rate limit
companion/           agente IPC
scripts/             pipeline de imagem (halftone, lockup, hero)
public/brand/        retrato, Ã­cone, lockup e fundos
```

## Deploy

1. Importe o repo na Vercel.
2. Crie um Postgres (Neon) e conecte ao projeto â€” `DATABASE_URL` entra sozinho.
3. Configure `SESSION_SECRET`, `DISCORD_CLIENT_ID` e `DISCORD_REDIRECT_URI`.
4. No portal do Discord: adicione a Redirect URI e marque **Public Client**.
5. Deploy.

`GET /api/health` responde `{"ok":true,"db":"up","driver":"postgres"}`.

## Notas e limites

- O **Rich Presence** depende do companion rodando na mÃ¡quina com o Discord aberto; nenhum site
  consegue setar presenÃ§a de outra pessoa por HTTP.
- O **envio de horas** das badges acontece no console do Discord (script gerado no painel), porque
  a telemetria precisa do token de analytics do prÃ³prio cliente.
- O catÃ¡logo de jogos vem do Discord e nÃ£o traz capas; a UI usa monogramas.

## CrÃ©ditos

- Retrato: **Ada Lovelace** por A. E. Chalon (1840), domÃ­nio pÃºblico.
- Pipeline de imagem: dithering ordenado (Bayer 8Ã—8) e duotone em `scripts/halftone.mjs`.
- Sem afiliaÃ§Ã£o com Discord Inc.

