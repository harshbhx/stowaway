#!/usr/bin/env bash
# Build STOWAWAY's MCP server, stage the image, deploy the Worker "stowaway-mcp" and its container, then wake the
# new instance and wait until its graph is loaded. Needs Docker (to build the image) and CLOUDFLARE_API_TOKEN with
# Workers and Containers edit rights; run from a checkout after `pnpm install --frozen-lockfile`.
# Used by .github/workflows/mcp-deploy.yml. Never touches the site's Worker.
# Optional: GEN (the instances' generation, default the commit), INSTANCE_TYPE (overrides wrangler.jsonc), WAKE=0
# (leave the new instance asleep, to time a cold start).
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
root=$(cd "$here/../.." && pwd)
gen=${GEN:-$(git -C "$root" rev-parse --short=7 HEAD)}

pnpm --dir "$root" build:mcp
bash "$here/stage.sh"
cd "$here"
npm ci --no-audit --no-fund
npx tsc -p .
vars=(--var "GEN:$gen")
[ -n "${INSTANCE_TYPE:-}" ] && vars+=(--var "INSTANCE_TYPE:$INSTANCE_TYPE")
npx wrangler deploy "${vars[@]}" 2>&1 | tee deploy.log
url=$(grep -o 'https://[a-zA-Z0-9.-]*\.workers\.dev' deploy.log | head -1 || true)
[ -n "$url" ] || { echo "no workers.dev URL in the deploy output" >&2; exit 1; }
echo "MCP_URL=$url" >> "${GITHUB_ENV:-/dev/null}"

if [ "${WAKE:-1}" = "0" ]; then echo "Deployed: $url/mcp (left asleep)"; exit 0; fi

# wake the new generation: /health waits (up to 5 min a try) for the container to start and load the graph
t0=$(date +%s)
for i in $(seq 1 3); do
  code=$(curl -s -o health.json -w '%{http_code}' --max-time 330 "$url/health" || true)
  [ "$code" = "200" ] && break
  echo "health: $code; waiting"
  sleep 10
done
echo "health after $(( $(date +%s) - t0 )) s: $(cat health.json 2>/dev/null)"
[ "$code" = "200" ]
echo "Deployed: $url/mcp"
