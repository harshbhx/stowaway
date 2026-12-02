import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../..", import.meta.url));

export default defineConfig({
  plugins: [react()],
  worker: { format: "es" },
  server: { fs: { allow: [root] } },
  resolve: { alias: { "@queries": `${root}/queries` } },
  optimizeDeps: { exclude: ["@relate/relate-wasm"] },
  build: { target: "es2022", sourcemap: true },
  test: { environment: "node", include: ["src/**/*.test.ts"], testTimeout: 120000, hookTimeout: 240000 },
});
