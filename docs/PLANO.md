# Plano — missão Ada

## O que já existe
- Landing + dashboard (Next 16, CSS próprio), sidebar refatorada, tema escuro.
- OAuth2 PKCE + sessão HMAC httpOnly; contas múltiplas; plataforma; RPC (SDK/agente).
- Health `GET /api/health` (db). Sem status do bot.
- Storage: Postgres `app_kv` (JSONB) — sem schema relacional.

## O que falta (por fase)
1. **Base** — monorepo pnpm; `packages/db` (Drizzle); seleção de guild com permissão
   (ADMINISTRATOR/MANAGE_GUILD); guard `requireGuildAccess`; convite mínimo; health com bot;
   rate limit por IP/usuário; zod nas rotas.
2. **Moderação** — anti-spam (menções, flood, duplicadas), anti-raid (audit log), age-gate,
   punições escalonáveis, isenções, logs.
3. **Tickets** — painéis, modal, canal privado, assumir/prioridade/fechar, transcript, logs.
4. **Stats** — `daily_stats`, `member_activity`, buffer + flush 20s, XP/nível, APIs e gráficos.
5. **Badges internos** — definições por guild, avaliação idempotente, cargos de recompensa.
6. **Boas-vindas/registros** — mensagem com variáveis, cargo automático, canais por tipo de log.
7. **Agente** — `@xhayper/discord-rpc`, token de agente (hash), polling ETag, heartbeat, CLI.
8. **Contas/plataforma** — refresh automático, status do bot, checklist de configuração.
9. **Sidebar/UX** — itens novos (Moderação, Tickets, Stats, Servidor, Boas-vindas, Registros).
10. **Qualidade** — testes (janelas, XP, permissões, convite), headers, README com diagrama.

## Ordem de execução
Fase 1 (estrutura + auth/permissões) → 2 (moderação) → 3 (tickets) → 4 (stats) →
5 (badges) → 6 (welcome/logs) → 7 (agente) → 8 (contas/plataforma) → 10 (testes/docs).

## Dúvidas registradas
- `guildAuditLogEntryCreate` exige intent `GuildModeration` (já incluída).
- Botões de Rich Presence não aparecem no próprio cliente do usuário — documentar na UI.
