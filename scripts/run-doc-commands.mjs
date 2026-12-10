#!/usr/bin/env node
// Runs the commands README.md and JUDGE.md tell a judge to type.
//
// A command block is marked by an HTML comment just before its fence, blank lines allowed between (invisible on GitHub):
//
//   <!-- runnable -->                                  run it
//   <!-- runnable timeout=600 -->                      with its own time limit in seconds (default 300)
//   <!-- runnable omit-lines="^pnpm dev" -->           run it without the lines matching this regex
//   <!-- runnable stays-up -->                         a server: passes if it exits 0 or is still up at the limit
//   <!-- runnable skip-ci="needs an API key" -->       not run in CI; the reason is required and is reported
//
// Rules the check enforces: every sh, bash, zsh, shell, powershell or console fence in these files carries a
// marker, so a new command cannot be added without being run or explained; skip-ci needs a reason.
//
// Usage:
//   node scripts/run-doc-commands.mjs --check     check the markers only (fast, no commands run)
//   node scripts/run-doc-commands.mjs --list      list what would run and what is skipped
//   node scripts/run-doc-commands.mjs             run them, in file order, from the repository root
//   (--only SUBSTRING runs just the blocks whose first line contains it)
//
// Each runnable block is one bash script (`set -eo pipefail`, stdin closed) in a fresh process in the repo root,
// so state that has to carry over from one block to the next lives on disk (the .venv, node_modules).
// Lines that clone the repository are dropped: CI already has the commit under test, which is the point.

import { readFileSync, appendFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FILES = process.env.DOC_COMMAND_FILES ? process.env.DOC_COMMAND_FILES.split(",") : ["README.md", "JUDGE.md", "docs/RELATE.md", "docs/AGENT.md", "docs/REPRODUCE.md"];
const SHELL_LANGS = new Set(["sh", "bash", "zsh", "shell", "console", "powershell", "pwsh", "ps1"]);
const DEFAULT_TIMEOUT = 300;
const CLONE = /^\s*git clone\b/;

export function parseBlocks(file, text) {
  const lines = text.split(/\r?\n/);
  const blocks = [];
  const problems = [];
  for (let i = 0; i < lines.length; i++) {
    const m = /^```\s*([A-Za-z0-9_+-]*)/.exec(lines[i]);
    if (!m) continue;
    const lang = m[1].toLowerCase();
    let end = i + 1;
    while (end < lines.length && !/^```\s*$/.test(lines[end])) end++;
    const body = lines.slice(i + 1, end);
    let prev = i - 1; // the marker may be separated from its fence by blank lines only (a <details> fold, say)
    while (prev >= 0 && lines[prev].trim() === "") prev--;
    const marker = prev >= 0 ? /^<!--\s*runnable\b(.*?)-->\s*$/.exec(lines[prev]) : null;
    const where = `${file}:${i + 1}`;
    if (marker) {
      const attrs = marker[1];
      const skip = /\bskip-ci="([^"]*)"/.exec(attrs);
      const timeout = /\btimeout=(\d+)/.exec(attrs);
      const omit = /\bomit-lines="([^"]*)"/.exec(attrs);
      const block = {
        file, line: i + 1, where, lang, body,
        skip: skip ? skip[1].trim() : null,
        timeout: timeout ? Number(timeout[1]) : DEFAULT_TIMEOUT,
        omit: omit ? omit[1] : null,
        staysUp: /\bstays-up\b/.test(attrs),
      };
      if (skip && !block.skip) problems.push(`${where}: skip-ci needs a reason`);
      if (!skip && /\bskip-ci\b/.test(attrs)) problems.push(`${where}: write skip-ci="reason"`);
      if (!SHELL_LANGS.has(lang)) problems.push(`${where}: runnable marker before a "${lang}" fence`);
      if (block.omit) { try { new RegExp(block.omit); } catch { problems.push(`${where}: bad omit-lines regex`); } }
      if (!block.skip && /^\s*(powershell|pwsh|ps1)$/.test(lang)) problems.push(`${where}: PowerShell blocks cannot run on the Linux job; add skip-ci`);
      blocks.push(block);
    } else if (SHELL_LANGS.has(lang)) {
      problems.push(`${where}: a ${lang} block with no <!-- runnable ... --> marker above it`);
    }
    i = end;
  }
  return { blocks, problems };
}

function script(block) {
  const omit = block.omit ? new RegExp(block.omit) : null;
  return block.body
    .filter((l) => !CLONE.test(l)) // the checkout is the clone; its `cd stowaway` is on the same line
    .filter((l) => !(omit && omit.test(l)))
    .join("\n");
}

function loadAll() {
  const blocks = [];
  const problems = [];
  for (const f of FILES) {
    const r = parseBlocks(f, readFileSync(join(root, f), "utf8"));
    blocks.push(...r.blocks);
    problems.push(...r.problems);
  }
  return { blocks, problems };
}

function runOne(block) {
  return new Promise((res) => {
    const t0 = Date.now();
    const home = process.env.HOME || process.env.USERPROFILE || "";
    const child = spawn("bash", ["-c", "set -eo pipefail\n" + script(block)], {
      cwd: root,
      env: { ...process.env, PATH: `${join(home, ".local", "bin")}${process.platform === "win32" ? ";" : ":"}${process.env.PATH}`, RELATE_TELEMETRY: "off", CI: "1" },
      stdio: ["ignore", "inherit", "inherit"],
      detached: process.platform !== "win32",
    });
    let timedOut = false;
    const killer = setTimeout(() => {
      timedOut = true;
      try { process.platform === "win32" ? child.kill() : process.kill(-child.pid, "SIGKILL"); } catch { /* gone */ }
    }, block.timeout * 1000);
    child.on("exit", (code) => {
      clearTimeout(killer);
      const secs = ((Date.now() - t0) / 1000).toFixed(1);
      if (timedOut) res({ ok: block.staysUp, note: block.staysUp ? `still up after ${block.timeout}s, as a server should be` : `timed out after ${block.timeout}s`, secs });
      else res({ ok: code === 0, note: code === 0 ? "exit 0" : `exit ${code}`, secs });
    });
    child.on("error", (e) => { clearTimeout(killer); res({ ok: false, note: String(e), secs: "0" }); });
  });
}

const first = (b) => (b.body.find((l) => l.trim() && !l.trim().startsWith("#") && !CLONE.test(l)) || "").trim().slice(0, 70);

async function main() {
  const args = process.argv.slice(2);
  const { blocks, problems } = loadAll();
  if (problems.length) {
    console.error("Marker problems:\n" + problems.map((p) => "  " + p).join("\n"));
    process.exit(1);
  }
  const rows = blocks.map((b) => ({ b, status: b.skip ? "skip" : "run" }));
  const summary = [];
  const say = (s) => { console.log(s); summary.push(s); };
  if (args.includes("--check")) {
    console.log(`${blocks.length} command blocks marked, ${blocks.filter((b) => b.skip).length} skipped with a reason.`);
    return;
  }
  const onlyIdx = args.indexOf("--only");
  const only = onlyIdx >= 0 ? args[onlyIdx + 1] : null;
  if (args.includes("--list")) {
    for (const { b, status } of rows) console.log(`${status.padEnd(5)} ${b.where.padEnd(14)} ${first(b)}${b.skip ? `   [skip: ${b.skip}]` : ""}${b.omit ? `   [omits /${b.omit}/]` : ""}`);
    return;
  }
  let failed = 0;
  const results = [];
  for (const { b, status } of rows) {
    if (only && !first(b).includes(only)) continue;
    if (status === "skip") { results.push({ b, r: { ok: true, note: `skipped: ${b.skip}`, secs: "-" }, skipped: true }); continue; }
    console.log(`\n=== ${b.where}: ${first(b)} (limit ${b.timeout}s)`);
    const r = await runOne(b);
    if (!r.ok) failed++;
    console.log(`=== ${b.where}: ${r.ok ? "ok" : "FAILED"} (${r.note}, ${r.secs}s)`);
    results.push({ b, r, skipped: false });
  }
  say("\nDocumented commands run in CI");
  for (const { b, r, skipped } of results) {
    say(`  ${skipped ? "SKIP" : r.ok ? "ok  " : "FAIL"} ${b.where.padEnd(14)} ${first(b).padEnd(50)} ${r.note}${skipped ? "" : ` (${r.secs}s)`}`);
  }
  if (process.env.GITHUB_STEP_SUMMARY) {
    const md = ["### Documented commands", "", "| Result | Where | First command | Note |", "|---|---|---|---|",
      ...results.map(({ b, r, skipped }) => `| ${skipped ? "skipped" : r.ok ? "ran" : "FAILED"} | ${b.where} | \`${first(b).replace(/\|/g, "\\|")}\` | ${r.note} |`), ""].join("\n");
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
  }
  if (failed) { console.error(`${failed} documented command block(s) failed`); process.exit(1); }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
