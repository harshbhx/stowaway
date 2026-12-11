# STOWAWAY's MCP server over Streamable HTTP, for Cloudflare Containers (wrangler.jsonc). linux/amd64, as Cloudflare
# Containers require. The build context is this folder after ./stage.sh has put the built server (app/dist-mcp)
# and the graph files it reads (app/public/graph) in app/; .dockerignore keeps everything else out.
FROM --platform=linux/amd64 node:22-bookworm-slim

ENV NODE_ENV=production
WORKDIR /app

# only the server's runtime dependencies, from their lockfile
COPY runtime/package.json runtime/package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund && npm cache clean --force

COPY app/ ./

USER node
EXPOSE 8080
# loads the whole graph at start; GET /health answers 200 once it has
CMD ["node", "dist-mcp/main.js", "--http", "--port", "8080", "--host", "0.0.0.0"]
