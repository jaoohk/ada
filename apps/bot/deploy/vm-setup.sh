#!/usr/bin/env bash
# Instala o bot da Ada como serviço systemd na VM.
# Requer ~/ada com dependências instaladas e .env.bot preenchido.
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
RUN_USER="$(whoami)"

if [ ! -f "$APP_DIR/.env.bot" ]; then
  echo "faltando $APP_DIR/.env.bot" >&2
  exit 1
fi

sudo tee /etc/systemd/system/ada-bot.service >/dev/null <<EOF
[Unit]
Description=Ada bot (discord.js)
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=$RUN_USER
WorkingDirectory=$APP_DIR
EnvironmentFile=$APP_DIR/.env.bot
ExecStart=/usr/bin/npm run start -w bot
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable --now ada-bot
sleep 4
systemctl is-active ada-bot || true
sudo journalctl -u ada-bot -n 15 --no-pager
