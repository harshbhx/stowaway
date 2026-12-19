import { defineConfig } from "vitest/config";
import type { Connect, Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import type { ServerResponse } from "node:http";
import { handleClaude } from "./worker/claude.ts";
import { handleLive } from "./worker/live.ts";
import { Counter, handlePulse, memoryKV } from "./worker/pulse.ts";

const root = fileURLToPath(new URL("../..", import.meta.url));

/** The two big downloads of a first visit, in bytes as the page reads them (decoded). The servers compress
 *  them, so the response cannot say how big they are; the worker counts against these to show real progress. */
const bytes = (path: string) => {
  try {
    return statSync(path).size;
  } catch {
    return 0;
  }
};
const SIZES = {
  __WASM_BYTES__: bytes(createRequire(import.meta.url).resolve("@relate/relate-wasm/relate_bg.wasm")),
  __CORE_BYTES__: bytes(fileURLToPath(new URL("public/graph/core.json", import.meta.url))),
};

/** /api/claude, /api/pulse and /api/live-score (always from the committed snapshot, never KV) in local development, from the same code as the live site's Worker (worker/claude.ts,
 *  worker/pulse.ts). The key is the ANTHROPIC_API_KEY environment variable: it stays in this Node process and never
 *  reaches the browser. `pnpm dev` uses it when it is set (STOWAWAY_SITE_KEY=0 turns it off); `vite preview`, which
 *  the browser tests run against, only with STOWAWAY_SITE_KEY=1, so tests never spend a real key. KV is a store in
 *  this process's memory: the pulse starts at zeros and the cache of answers empty each time the server starts. */
function siteRoutes(): Plugin {
  let preview = false;
  const kv = memoryKV();
  const pulse = new Counter();
  const later = (work: Promise<unknown>) => void work.catch(() => {});
  const key = () => (preview && process.env.STOWAWAY_SITE_KEY !== "1") || (!preview && process.env.STOWAWAY_SITE_KEY === "0") ? undefined : process.env.ANTHROPIC_API_KEY;
  const handle: Connect.NextHandleFunction = (req, res: ServerResponse, next) => {
    const path = req.url?.split("?")[0];
    if (path !== "/api/claude" && path !== "/api/pulse" && path !== "/api/live-score") return next();
    void (async () => {
      const chunks: Buffer[] = [];
      for await (const c of req) chunks.push(c as Buffer);
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) if (typeof v === "string") headers.set(k, v);
      const body = req.method === "GET" || req.method === "HEAD" ? undefined : Buffer.concat(chunks);
      const request = new Request(`http://${req.headers.host}${req.url}`, { method: req.method, headers, body });
      const r =
        path === "/api/live-score"
          ? await handleLive(request, { snapshot: async () => JSON.parse(readFileSync(new URL("public/live-snapshot.json", import.meta.url), "utf8")) })
          : path === "/api/pulse"
            ? await handlePulse(request, { PULSE: kv }, { waitUntil: later, counter: pulse })
            : await handleClaude(request, { ANTHROPIC_API_KEY: key(), PULSE: kv }, { waitUntil: later, count: (c) => pulse.add(kv, c, later) });
      res.statusCode = r.status;
      r.headers.forEach((v, k) => res.setHeader(k, v));
      res.end(await r.text());
    })().catch(next);
  };
  return {
    name: "stowaway-site-routes",
    // the routes always answer, as the live Worker does: the pulse with zeros at first; Claude, without a key, says
    // it isn't set up (503)
    configureServer(server) {
      server.middlewares.use(handle);
    },
    configurePreviewServer(server) {
      preview = true;
      server.middlewares.use(handle);
    },
  };
}

// The MCP server is built from the same sources with `vite build --ssr`; it needs none of the site's files.
export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react(), siteRoutes()],
  define: SIZES,
  worker: { format: "es" },
  server: { fs: { allow: [root] } },
  resolve: { alias: { "@queries": `${root}/queries` } },
  optimizeDeps: { exclude: ["@relate/relate-wasm"] },
  build: { target: "es2022", sourcemap: true, copyPublicDir: !isSsrBuild },
  test: { environment: "node", include: ["src/**/*.test.ts"], testTimeout: 120000, hookTimeout: 240000 },
}));
