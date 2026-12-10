#!/usr/bin/env node
// Builds the npm package stowaway-mcp from this repository. `npm pack` and `npm publish` run it first (prepack).
//
//   1. the MCP server exactly as `pnpm build:mcp` builds it (apps/web/src/mcp/main.ts -> apps/web/dist-mcp/main.js),
//      copied to dist-mcp/main.js here;
//   2. the graph files the server reads (core.json, seen.json, routes-<year>.json; engine/nodeHost.ts), copied to
//      public/graph/ here, where the server's default --graph-dir (../public/graph next to main.js) finds them;
//   3. LICENSE from the repository root.
//
// It also checks what would otherwise break quietly: every package the bundle imports is a declared dependency, each
// dependency's version is the one in pnpm-lock.yaml, and server.json carries this package's version.
// Needs `pnpm install` in the repository first. No other tools.
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..", "..");
const web = join(root, "apps", "web");
const pkg = JSON.parse(readFileSync(join(here, "package.json"), "utf8"));
const fail = (m) => {
  process.stderr.write(`build: ${m}\n`);
  process.exit(1);
};

// 1. the server, built by the repository's own script
const built = spawnSync("pnpm", ["build:mcp"], { cwd: root, stdio: ["ignore", "inherit", "inherit"], shell: process.platform === "win32" });
if (built.status !== 0) fail(`pnpm build:mcp failed (exit ${built.status})`);
let js = readFileSync(join(web, "dist-mcp", "main.js"), "utf8");

// engine/client.ts imports React hooks the server never calls: the bundler drops every binding but keeps a bare
// `import "react";`. Drop that line so the package needs no React, and stop if React is ever really used.
js = js.replace(/^import "react";\r?\n/m, "");
if (/["']react["']/.test(js)) fail("the bundle uses React; add react to dependencies or keep it out of the server");

const deps = pkg.dependencies ?? {};
const imported = new Set([...js.matchAll(/^(?:import|export)\b[^"'\n]*?["']([^"'.][^"']*)["'];?$/gm)].map((m) => m[1]));
for (const spec of imported) {
  if (spec.startsWith("node:")) continue;
  const name = spec.startsWith("@") ? spec.split("/").slice(0, 2).join("/") : spec.split("/")[0];
  if (!(name in deps)) fail(`the bundle imports ${spec}, but ${name} is not in package.json dependencies`);
}

rmSync(join(here, "dist-mcp"), { recursive: true, force: true });
mkdirSync(join(here, "dist-mcp"), { recursive: true });
writeFileSync(join(here, "dist-mcp", "main.js"), js);

// 2. the graph: only the files the server reads
const src = join(web, "public", "graph");
const files = readdirSync(src).filter((f) => f === "core.json" || f === "seen.json" || /^routes-\d{4}\.json$/.test(f));
for (const need of ["core.json", "seen.json", "routes-2023.json"]) if (!files.includes(need)) fail(`${need} is missing from apps/web/public/graph`);
const out = join(here, "public", "graph");
rmSync(join(here, "public"), { recursive: true, force: true });
mkdirSync(out, { recursive: true });
let bytes = 0;
for (const f of files.sort()) {
  copyFileSync(join(src, f), join(out, f));
  bytes += statSync(join(out, f)).size;
}

// 3. the licence
copyFileSync(join(root, "LICENSE"), join(here, "LICENSE"));

// each dependency at the version the repository installs and tests (pnpm-lock.yaml's packages section)
const lock = readFileSync(join(root, "pnpm-lock.yaml"), "utf8");
for (const [name, version] of Object.entries(deps)) {
  if (!/^\d+\.\d+\.\d+$/.test(version)) fail(`${name}: pin an exact version, not ${version}`);
  if (!new RegExp(`^  '?${name.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}@${version.replace(/\./g, "\\.")}'?:`, "m").test(lock)) {
    fail(`${name}@${version} is not the version in pnpm-lock.yaml`);
  }
}

const server = JSON.parse(readFileSync(join(here, "server.json"), "utf8"));
const listed = server.packages?.find((p) => p.identifier === pkg.name);
if (server.version !== pkg.version || listed?.version !== pkg.version) fail(`server.json must say version ${pkg.version} (top level and its npm package)`);
if (server.name !== pkg.mcpName) fail(`server.json name ${server.name} must equal package.json mcpName ${pkg.mcpName}`);

const mb = (n) => `${(n / 1e6).toFixed(1)} MB`;
process.stdout.write(`build: ${pkg.name} ${pkg.version}: dist-mcp/main.js (${mb(js.length)}), public/graph/ ${files.length} files (${mb(bytes)}): ${files.join(", ")}\n`);
