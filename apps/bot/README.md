# Bot da Ada

Worker do Gateway do Discord (discord.js v14). Roda em processo longo: Railway, Fly, Render ou VPS.

```bash
cp .env.example .env
pnpm install
pnpm --filter bot dev
```

## Intents privilegiadas

No [Developer Portal](https://discord.com/developers/applications) → **Bot**, ative:

- **Server Members Intent** (`GuildMembers`) — necessário para age-gate, boas-vindas e cargos.
- **Message Content Intent** (`MessageContent`) — necessário para anti-spam por conteúdo.

Sem elas o bot conecta, mas perde esses eventos.

## O que este worker faz

| Evento | Ação |
| --- | --- |
| `messageCreate` | conta mensagens, dá XP (cooldown 60s) e roda anti-spam (menções, repetição) |
| `guildMemberAdd` | age-gate, boas-vindas, cargo automático, estatística de entrada |
| `guildMemberRemove` | log de saída e estatística |
| `voiceStateUpdate` | sessões de voz (buffer em memória) |
| `guildAuditLogEntryCreate` | anti-raid por janela deslizante (ban, kick, role/channel delete, webhook, bot) |
| `guildCreate` / `guildDelete` | registra a guild no banco / marca remoção |

A cada 20s os buffers de estatística são gravados; a cada 30s o `bot_status` é atualizado (usado pelo
`/api/health`); a cada 10s o bot relê `guild_settings.config_version` e recarrega a configuração mudada
no painel.

## Estrutura

```
src/window.ts      janela deslizante (testada)
src/config.ts      schemas zod + cache de configuração
src/stats.ts       buffers de mensagens/voz, XP e flush
src/moderation.ts  anti-spam, anti-raid, age-gate, boas-vindas
src/index.ts       cliente e wiring dos eventos
```
