# AGENTS.md

Guia para agentes que trabalharem neste repositório.

## Stack detectada

| Camada | Hoje |
| --- | --- |
| Web | Next.js 16 (App Router) · React 19 · TypeScript · CSS próprio |
| Dados | Neon Postgres via `@neondatabase/serverless` (JSONB `app_kv`) |
| Auth | Discord OAuth2 Authorization Code + PKCE (S256), cookie HMAC httpOnly |
| Deploy | Vercel (projeto `ada-app`, domínio `ada-hq.vercel.app`) |
| Bot / Agente | inexistentes até a Fase 1 da missão |

## Alvo da migração (missão atual)

Monorepo pnpm:

```
apps/web      painel + landing (move do atual)
apps/bot      worker discord.js v14 (processo longo)
apps/agent    agente de Rich Presence (CLI)
packages/db   schema Drizzle + client compartilhado
```

Decisões:

- Serverless não mantém Gateway: bot em processo longo, banco compartilhado.
- Config do painel chega ao bot por `guild_settings.config_version` (poll de 10s) + cache em memória.
- Tokens do Discord criptografados (AES-256-GCM, chave em `TOKEN_ENCRYPTION_KEY`).
- Validação de entrada com zod em toda rota de API.

## Convenções

- TypeScript estrito; sem `any` novo sem justificativa.
- Nomes de tabelas em `snake_case`, colunas em `snake_case`, tipos em `camelCase`.
- Rotas de API: `app/api/**/route.ts`, sempre `readSession()` + checagem de permissão da guild.
- Erros: `{ error: string }` com status adequado (400/401/403/404/429/503).
- UI em PT-BR, tema escuro, tokens em `app/globals.css`.

## Comandos

```bash
pnpm install
pnpm --filter web dev          # painel em http://localhost:3000
pnpm --filter web build
pnpm --filter bot dev
pnpm --filter agent dev
pnpm -r typecheck
pnpm -r test
pnpm db:generate               # drizzle-kit generate
pnpm db:push                   # aplica schema no banco
```

## Status das fases

| Fase | Status |
| --- | --- |
| 1 · Base/auth/permissões | feito |
| 2 · Moderação/anti-raid | parcial (spam, raid, age-gate, welcome, stats) |
| 3 · Tickets | pendente |
| 4 · Estatísticas | pendente |
| 5 · Badges internos | pendente |
| 6 · Boas-vindas/registros | pendente |
| 7 · Rich Presence/agente | parcial (agente legado em `apps/agent`) |
| 8 · Contas/plataforma | parcial (contas e plataforma existem no web) |
| 9 · Sidebar/UX | feito no web |
| 10 · Qualidade/docs | pendente |

## Pendências

- Migrar o web para `apps/web` e ajustar o Root Directory na Vercel.
- Bot: intents privilegiadas precisam ser ativadas no Developer Portal.
- Tickets: fluxo completo (painel, modal, transcript) ainda não implementado.
- Testes: janela deslizante e XP cobertos (apps/bot/test). Faltam permissões/convite/health.
- Tickets, estatísticas no painel, badges CRUD, registros e agente novo ainda não implementados.
- Vercel: Root Directory agora é apps/web.
