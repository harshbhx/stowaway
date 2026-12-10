#!/usr/bin/env bash
# Put the image's files in deploy/mcp/app/: the built MCP server (run `pnpm build:mcp` first) and the graph files it
# reads (core.json, the routes of every capsule, seen.json). Nothing else goes in the image (.dockerignore).
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
root=$(cd "$here/../.." && pwd)
src="$root/apps/web"
[ -f "$src/dist-mcp/main.js" ] || { echo "no $src/dist-mcp/main.js: run pnpm build:mcp first" >&2; exit 1; }
rm -rf "$here/app"
mkdir -p "$here/app/dist-mcp" "$here/app/public/graph"
cp "$src/dist-mcp/main.js" "$here/app/dist-mcp/"
cp "$src/public/graph/core.json" "$src/public/graph/seen.json" "$src"/public/graph/routes-*.json "$here/app/public/graph/"
du -sh "$here/app"
