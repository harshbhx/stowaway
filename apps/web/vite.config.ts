import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../..", import.meta.url));

// The MCP server is built from the same sources with `vite build --ssr`; it needs none of the site's files.
export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react()],
  worker: { format: "es" },
  server: { fs: { allow: [root] } },
  resolve: { alias: { "@queries": `${root}/queries` } },
  optimizeDeps: { exclude: ["@relate/relate-wasm"] },
  build: { target: "es2022", sourcemap: true, copyPublicDir: !isSsrBuild },
  test: { environment: "node", include: ["src/**/*.test.ts"], testTimeout: 120000, hookTimeout: 240000 },
}));
