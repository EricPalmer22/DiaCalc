#!/usr/bin/env bash
# Runs on the server: pull main, build, restart under pm2, check it answers.
set -euo pipefail

cd "$(dirname "$0")/.."

# Deploys use a non-interactive shell, where Ubuntu's ~/.bashrc never loads nvm.
if ! command -v node >/dev/null && [ -s "$HOME/.nvm/nvm.sh" ]; then
  set +eu
  . "$HOME/.nvm/nvm.sh"
  set -eu
fi

git fetch origin
git reset --hard origin/main

# The build tools are devDependencies.
npm ci --include=dev --no-audit --no-fund
npm run build

pm2 startOrReload ecosystem.config.cjs --update-env
pm2 save

port=$(node -p "require('./ecosystem.config.cjs').apps[0].env.PORT")
for _ in {1..10}; do
  sleep 1
  if curl -fsS --compressed "http://127.0.0.1:$port/" 2>/dev/null | grep -q DiaCalc; then
    echo "DiaCalc is serving on port $port"
    exit 0
  fi
done

echo "DiaCalc did not answer on port $port. Recent logs:" >&2
pm2 logs diacalc --lines 40 --nostream >&2
exit 1
