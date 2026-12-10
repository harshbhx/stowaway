#!/usr/bin/env bash
# Runs once when the dev container is created. Installs what CI installs, except the Relate CLI:
# the pipeline (Python, with the Relate 1.5.0 bindings it pins), the newest Relate CLI (any query must use --read-only), pnpm (from package.json's packageManager) and the site.
# Nothing here downloads or rebuilds the data: the committed store and capsules are used as they are.
set -euo pipefail

echo "== The pipeline (Python), with the Relate bindings it pins"
python -m pip install --disable-pip-version-check -q -e "pipeline[dev]" \
  || python -m pip install --disable-pip-version-check -q --user -e "pipeline[dev]"

echo "== The Relate CLI (the installer checks its signature)"
curl -sSfL https://relatedb.ai/install.sh | bash
export PATH="$HOME/.local/bin:$PATH"
relate telemetry off || true

echo "== pnpm and the site's packages"
corepack enable 2>/dev/null || sudo env "PATH=$PATH" corepack enable
pnpm install --frozen-lockfile

cat <<'EOF'

STOWAWAY is ready.
  stowaway verify     re-run the registered test in Relate and check every published hash (about a minute)
  pnpm dev            the site, on the forwarded port 5173
  pnpm dev:docs       the docs, on port 3001
  pnpm test           the browser graph answers exactly like data/stowaway.rl
  relate -d data/stowaway.rl --read-only "MATCH (t:Taxon) RETURN count(t)"
EOF
