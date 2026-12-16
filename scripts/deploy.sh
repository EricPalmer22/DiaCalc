#!/usr/bin/env bash
# Run from your laptop: test, build, push main, then update the server over SSH.
set -euo pipefail

cd "$(dirname "$0")/.."
. scripts/deploy.env

if [ "$(git branch --show-current)" != main ]; then
  echo "Deploys go from main. Switch to it first." >&2
  exit 1
fi

if [ -n "$(git status --porcelain)" ]; then
  git status --short
  echo "Commit your changes first. The server only gets what is on GitHub." >&2
  exit 1
fi

npm test
npm run build
git push origin main

ssh -i "$DEPLOY_KEY" "$DEPLOY_USER@$DEPLOY_HOST" ./DiaCalc/scripts/server-update.sh
