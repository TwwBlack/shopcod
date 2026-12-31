#!/bin/bash
# Instala a versão do GitHub na VPS. Prepara e testa numa pasta separada; só troca se funcionar.
set -euo pipefail
export PATH="$PATH:/root/.bun/bin" PAGER=cat SYSTEMD_PAGER=cat
FONTE="$(cd "$(dirname "$0")" && pwd)"
NOVO=/root/shopcod-novo
quando=$(date +%F-%H%M%S)
db() { docker exec -i supabase-db psql -P pager=off -v ON_ERROR_STOP=1 -U postgres -d postgres "$@"; }
status() { curl -s -o /dev/null -w '%{http_code}' --max-time 10 "http://127.0.0.1:$1/" || true; }

echo "1/5 Preparando pasta separada (o site continua no ar)"
rm -rf "$NOVO"; cp -a /opt/shopcod "$NOVO"
tar -C "$FONTE" --exclude=.git --exclude=.env -cf - . | tar -C "$NOVO" -xf -
cd "$NOVO"; rm -rf .output
echo "2/5 Build"
bun install </dev/null >/root/build.log 2>&1
bun run build </dev/null >>/root/build.log 2>&1
test -f .output/server/index.mjs
echo "3/5 Testando na porta 3001"
PID=$(systemctl show shopcod -p MainPID --value)
test "$PID" != 0 || { echo "PAREI: o site atual está parado."; exit 1; }
mapfile -d '' AMB < "/proc/$PID/environ"
env "${AMB[@]}" PORT=3001 NITRO_PORT=3001 HOST=127.0.0.1 NITRO_HOST=127.0.0.1 node .output/server/index.mjs >/root/teste.log 2>&1 &
T=$!; sleep 6; codigo=$(status 3001); kill $T 2>/dev/null || true
case "$codigo" in 200|30?) ;; *) echo "PAREI: a versão nova não respondeu ($codigo). O site não foi alterado. Veja /root/teste.log"; exit 1;; esac
echo "4/5 Backup e banco"
docker exec supabase-db pg_dump -U postgres postgres > "/root/backup-$quando.sql"
db -1 < drizzle/migrations/0018_ai_message_limits.sql
db < drizzle/migrations/0019_plan_texts.sql
db -c "update organizations o set ai_limit_message = (select a.limit_reached_message from ai_agents a where a.organization_id = o.id and length(trim(a.limit_reached_message)) >= 5 limit 1) where o.ai_limit_message is null"
echo "5/5 Trocando o site"
systemctl stop shopcod
mv /opt/shopcod "/root/shopcod-antes-$quando"
mv "$NOVO" /opt/shopcod
systemctl start shopcod || true
sleep 8
codigo=$(status 3000)
case "$codigo" in
  200|30?) echo "TUDO CERTO (site: $codigo)"; db -c "select code, limits->>'mensagens_ia' as mensagens_ia from plans order by sort_order";;
  *) echo "Falhou ($codigo). Voltando o site anterior."
     systemctl stop shopcod
     mv /opt/shopcod "/root/shopcod-falhou-$quando"
     mv "/root/shopcod-antes-$quando" /opt/shopcod
     systemctl start shopcod; exit 1;;
esac
