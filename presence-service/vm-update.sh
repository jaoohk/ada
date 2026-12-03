#!/usr/bin/env bash
# Atualiza o presence-service na VM: baixa main.cpp do GitHub, compila e reinicia.
# Rode daqui: gcloud compute ssh ada-presence --zone=us-central1-a --command="sudo -n bash -s" < vm-update.sh
set -euo pipefail

SRC=https://raw.githubusercontent.com/jaoohk/ada/main/presence-service/main.cpp
DIR=/home/contato.joaohenriqueflima/presence-service
OWNER=contato.joaohenriqueflima

cd "$DIR"

echo "--- enums do SDK ---"
grep -rn "Competing\|Watching\|Listening" sdk/include | head -6 || true
if ! grep -rq "Competing" sdk/include; then
  echo "ENUM_MISSING: ActivityTypes sem Competing"
  exit 1
fi

echo "--- baixando main.cpp ---"
sudo -n -u "$OWNER" curl -fsSL -o main.cpp "$SRC"
grep -c "Competing" main.cpp

echo "--- compilando ---"
sudo -n -u "$OWNER" cmake --build build -j2

echo "--- reiniciando ---"
sudo -n systemctl restart ada-presence
sleep 2
sudo -n systemctl is-active ada-presence
echo "OK"
