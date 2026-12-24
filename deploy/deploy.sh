#!/bin/bash
# Publica a Encaixe na VPS: monta a imagem no Mac (linux/amd64), envia por SSH e recria o contêiner.
# Rollback: na VPS, docker tag encaixe:anterior encaixe:1 e recriar o contêiner com o mesmo docker run.
# Uso: deploy/deploy.sh   (rodar de uma cópia com node_modules fora do HD exFAT)
set -euo pipefail
cd "$(dirname "$0")/.."
HOST=${VPS_HOST:-root@77.216.203.35}
KEY=${VPS_KEY:-$HOME/.ssh/nexodesk-vps}
SSH="ssh -i $KEY -o BatchMode=yes"
TAG=encaixe:$(date +%Y%m%d%H%M)
find . -name '._*' -not -path './node_modules/*' -delete 2>/dev/null || true
find . -path ./node_modules -prune -o -type d -exec chmod 755 {} + -o -type f -exec chmod 644 {} +
chmod +x deploy/deploy.sh
docker buildx build --pull=false --platform linux/amd64 -t "$TAG" -t encaixe:1 --load .
docker save encaixe:1 | gzip | $SSH "$HOST" 'docker tag encaixe:1 encaixe:anterior 2>/dev/null || true; gunzip | docker load'
scp -i "$KEY" -o BatchMode=yes deploy/zz-encaixe.yaml "$HOST:/etc/easypanel/traefik/config/zz-encaixe.yaml"
$SSH "$HOST" '
  set -e
  docker rm -f encaixe >/dev/null 2>&1 || true
  docker run -d --name encaixe --restart unless-stopped --env-file /opt/encaixe/.env \
    -v /opt/encaixe/dados:/data \
    --network supabase_supabase_default --memory 384m --cpus 0.75 --read-only --tmpfs /tmp:size=96m encaixe:1 >/dev/null
  docker network connect easypanel encaixe
  for i in $(seq 1 15); do sleep 2; docker exec encaixe wget -qO- http://127.0.0.1:3000/healthz && break; done; echo'
