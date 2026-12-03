#!/usr/bin/env bash
# Instala/atualiza o bot da Ada nesta VM e registra como serviço systemd.
#
#   bash <(curl -fsSL https://raw.githubusercontent.com/jaoohk/ada/main/apps/bot/deploy/install.sh)
#
# Pede o token do bot e a DATABASE_URL na primeira execução.
set -euo pipefail

APP_DIR="$HOME/ada"
REPO="https://github.com/jaoohk/ada.git"

command -v node >/dev/null || {
  echo "Node.js não encontrado. Instale com: curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt-get install -y nodejs"
  exit 1
}

if [ -d "$APP_DIR/.git" ]; then
  echo "→ atualizando $APP_DIR"
  git -C "$APP_DIR" pull --ff-only
else
  echo "→ clonando em $APP_DIR"
  git clone -q "$REPO" "$APP_DIR"
fi

cd "$APP_DIR"

if [ ! -x node_modules/.bin/tsx ]; then
  echo "→ instalando dependências (pode levar ~1 min)"
  npm ci --no-audit --no-fund
fi

if [ ! -f .env.bot ]; then
  read -rp "DISCORD_BOT_TOKEN: " BOT_TOKEN
  read -rp "DATABASE_URL: " DB_URL
  umask 077
  printf 'DISCORD_BOT_TOKEN=%s\nDATABASE_URL=%s\nBOT_VERSION=0.2.0\n' "$BOT_TOKEN" "$DB_URL" > .env.bot
  chmod 600 .env.bot
fi

bash "$APP_DIR/apps/bot/deploy/vm-setup.sh"
