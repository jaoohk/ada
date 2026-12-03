# Bot da Ada em VM (Docker)

Roda o worker do Gateway na mesma VM do serviço de presença, sem custo adicional.

## 1. Na VM

```bash
git clone https://github.com/jaoohk/ada.git ~/ada && cd ~/ada
```

## 2. Variáveis (arquivo com permissão 600)

```bash
cat > .env.bot <<'EOF'
DISCORD_BOT_TOKEN=seu_token
DATABASE_URL=postgresql://...
BOT_VERSION=0.2.0
EOF
chmod 600 .env.bot
```

## 3. Subir

```bash
docker compose -f docker-compose.bot.yml up -d --build
docker logs -f ada-bot
```

Esperado no log: `[bot] online como Ada#0000 (N guilds)`.

## 4. Verificar

```bash
curl -s http://localhost:8080/health   # serviço de presença continua de pé
curl -s https://ada-hq.vercel.app/api/health
# {"ok":true,"db":"up","bot":"up",...}
```

## Atualizar

```bash
cd ~/ada && git pull && docker compose -f docker-compose.bot.yml up -d --build
```

## Intents

No Developer Portal → Bot: **Server Members Intent** e **Message Content Intent** ativadas.
