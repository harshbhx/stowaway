#!/usr/bin/env node
// `npx -y stowaway-mcp`: STOWAWAY's MCP server over stdio. The server is apps/web/src/mcp/main.ts in
// https://github.com/harshbhx/stowaway, built unchanged into ../dist-mcp/main.js; it finds the graph in
// ../public/graph, which ships in this package. Stdout carries only the protocol, so this writes to stderr.
import { readFileSync } from "node:fs";

const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

if (process.argv.includes("--version")) {
  process.stdout.write(`${pkg.version}\n`);
  process.exit(0);
}
if (process.argv.includes("--help")) {
  process.stderr.write(
    `${pkg.name} ${pkg.version} (npm): run it as \`npx -y ${pkg.name} [options]\`. The graph ships in this package, ` +
      "so --graph-dir is needed only for another graph. --version prints the package version.\n" +
      `Source and docs: ${pkg.homepage}, https://github.com/harshbhx/stowaway. The server's own help follows.\n\n`,
  );
}

await import("../dist-mcp/main.js");
