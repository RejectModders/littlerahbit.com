#!/bin/sh
# Panel startup: build only when the sources changed, then migrate and serve.
set -e
cd "$(dirname "$0")/.."

stamp=.next/source-stamp
# NEXT_PUBLIC_ values are written into the build, so they count as sources.
fingerprint=$({
  find app components lib instrumentation.ts proxy.ts next.config.ts \
    postcss.config.mjs tsconfig.json package.json pnpm-lock.yaml -type f -print0 |
    LC_ALL=C sort -z | xargs -0 sha256sum
  env | grep '^NEXT_PUBLIC_' | LC_ALL=C sort
} | sha256sum)

if [ "$fingerprint" != "$(cat "$stamp" 2>/dev/null)" ]; then
  # Gone until this build succeeds, even if the old sources come back.
  rm -f "$stamp"
  corepack pnpm install --frozen-lockfile --prod=false
  corepack pnpm build
  printf '%s\n' "$fingerprint" >"$stamp"
  corepack pnpm prune --prod --ignore-scripts
else
  echo "Sources unchanged, skipping the build."
fi

corepack pnpm db:migrate
corepack pnpm db:seed --first-run
# exec, so the stop signal reaches Node.
exec node node_modules/next/dist/bin/next start -H 0.0.0.0 -p "$SERVER_PORT"
