#!/usr/bin/env bash
# Dispara o rebuild do presence-service na VM em background (sobrevive a queda do Cloud Shell).
# Uso: gcloud compute ssh ada-presence --zone=us-central1-a --command="sudo -n bash -s" < vm-update.sh
# Acompanhe com: sudo tail -f /tmp/pb.log
set -euo pipefail

DIR=/home/contato.joaohenriqueflima/presence-service
OWNER=contato.joaohenriqueflima
SRC=https://raw.githubusercontent.com/jaoohk/ada/main/presence-service/main.cpp

grep -rq "Competing" "$DIR/sdk/include" || {
  echo "ENUM_MISSING"
  exit 1
}

sudo -n -u "$OWNER" curl -fsSL -o "$DIR/main.cpp" "$SRC"
grep -c "type=" "$DIR/main.cpp"

cat >/tmp/pb.sh <<'EOS'
#!/usr/bin/env bash
cd /home/contato.joaohenriqueflima/presence-service || exit 1
sudo -n -u contato.joaohenriqueflima cmake --build build -j2
sudo -n systemctl restart ada-presence
sleep 2
sudo -n systemctl is-active ada-presence
echo BUILD_DONE
EOS
chmod +x /tmp/pb.sh
: >/tmp/pb.log
setsid /tmp/pb.sh </dev/null >/tmp/pb.log 2>&1 &
sleep 1
echo "started; log em /tmp/pb.log"
