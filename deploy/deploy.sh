#!/usr/bin/env bash
# Deploys Patri on the server it runs on (personal-vm). Run from the repository folder:
#   ./deploy/deploy.sh <git-commit-or-branch>
# Safe by design (Deployment-Guide.md section 7): never runs `down`, `prune` or `--remove-orphans`,
# keeps the previous image as patri-web:rollback, and checks /health before finishing.
set -euo pipefail

REF="${1:-main}"
PROJECT=patri
PORT="$(grep -E '^PATRI_PORT=' .env 2>/dev/null | cut -d= -f2 || true)"
PORT="${PORT:-8160}"

echo "==> Fetching ${REF}"
git fetch --quiet origin
git checkout --quiet --detach "origin/${REF}" 2>/dev/null || git checkout --quiet --detach "${REF}"
echo "    now at $(git rev-parse --short HEAD)"

if docker image inspect patri-web:latest >/dev/null 2>&1; then
  echo "==> Keeping the current image as patri-web:rollback"
  docker tag patri-web:latest patri-web:rollback
fi

echo "==> Building and starting (docker compose -p ${PROJECT})"
docker compose -p "${PROJECT}" build
docker compose -p "${PROJECT}" up -d

echo "==> Waiting for http://127.0.0.1:${PORT}/health"
for i in $(seq 1 30); do
  if curl -fsS "http://127.0.0.1:${PORT}/health" >/dev/null; then
    echo "    healthy"
    exit 0
  fi
  sleep 2
done

echo "!! Health check failed. To roll back:"
echo "   docker tag patri-web:rollback patri-web:latest && docker compose -p ${PROJECT} up -d"
exit 1
