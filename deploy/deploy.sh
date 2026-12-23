#!/usr/bin/env bash
# Deploys Patri on the server it runs on (personal-vm). Run from the repository folder:
#   ./deploy/deploy.sh <git-commit-or-branch>
# Safe by design (Deployment-Guide.md section 7): never runs `down`, `prune` or `--remove-orphans`,
# keeps the previous images as patri-web:rollback and patri-engine:rollback, and checks /health and /api/health.
set -euo pipefail

REF="${1:-main}"
PROJECT=patri
PORT="$(grep -E '^PATRI_PORT=' .env 2>/dev/null | cut -d= -f2 || true)"
PORT="${PORT:-8160}"

echo "==> Fetching ${REF}"
git fetch --quiet origin
git checkout --quiet --detach "origin/${REF}" 2>/dev/null || git checkout --quiet --detach "${REF}"
echo "    now at $(git rev-parse --short HEAD)"

for img in patri-web patri-engine; do
  if docker image inspect "${img}:latest" >/dev/null 2>&1; then
    echo "==> Keeping the current image as ${img}:rollback"
    docker tag "${img}:latest" "${img}:rollback"
  fi
done

echo "==> Building and starting (docker compose -p ${PROJECT})"
docker compose -p "${PROJECT}" build
docker compose -p "${PROJECT}" up -d

echo "==> Waiting for http://127.0.0.1:${PORT}/health"
for i in $(seq 1 30); do
  if curl -fsS "http://127.0.0.1:${PORT}/health" >/dev/null; then
    echo "    web healthy"
    for j in $(seq 1 30); do
      if curl -fsS "http://127.0.0.1:${PORT}/api/health" >/dev/null; then
        echo "    engine healthy"
        exit 0
      fi
      sleep 2
    done
    echo "!! Engine /api/health failed (the site still serves sample data)."
    break
  fi
  sleep 2
done

echo "!! Health check failed. To roll back:"
echo "   docker tag patri-web:rollback patri-web:latest && docker tag patri-engine:rollback patri-engine:latest && docker compose -p ${PROJECT} up -d"
exit 1
