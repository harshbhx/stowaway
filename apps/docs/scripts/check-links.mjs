// Link check for the docs: every internal link resolves and every link into the repository points at a file that exists.
//   - /docs/<page>#<heading> links need that page (and heading) in content/docs
//   - #heading links need that heading on the same page
//   - https://github.com/harshbhx/stowaway/(blob|tree)/main/<path> links need <path> in the repository
//   - an issue-form link (issues/new?template=x.yml) needs .github/ISSUE_TEMPLATE/x.yml
//   - relative links need the file they name
//   - meta.json lists exactly the pages that exist
// Other external links are not fetched (no network, so the check is the same everywhere). Run: node scripts/check-links.mjs
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const content = resolve(here, "../content/docs");
const repo = resolve(here, "../../..");
const REPO_URL = "https://github.com/harshbhx/stowaway/";

const stripFences = (s) => s.replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, "");
/** GitHub's heading ids, which Fumadocs uses too: lower case, punctuation dropped, spaces to hyphens. */
const slug = (h) =>
  h
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[`*_~]/g, (c) => (c === "_" ? c : ""))
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}_\- ]/gu, "")
    .replace(/ /g, "-");

const files = readdirSync(content).filter((f) => f.endsWith(".mdx"));
const pages = new Map(); // slug -> { text, headings:Set }
for (const f of files) {
  const text = stripFences(readFileSync(join(content, f), "utf8"));
  const headings = new Set();
  for (const m of text.matchAll(/^#{1,6}[ \t]+(.+?)[ \t]*#*$/gm)) headings.add(slug(m[1]));
  pages.set(f.replace(/\.mdx$/, ""), { text, headings });
}

const problems = [];
const bad = (page, target, why) => problems.push(`${page}.mdx: ${target}  (${why})`);

for (const [page, { text, headings }] of pages) {
  const targets = new Set();
  for (const m of text.matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) targets.add(m[1]);
  for (const m of text.matchAll(/\bhref=(?:"([^"]+)"|\{"([^"]+)"\})/g)) targets.add(m[1] ?? m[2]);
  for (const t of targets) {
    if (t.startsWith("#")) {
      if (!headings.has(t.slice(1))) bad(page, t, "no such heading on this page");
    } else if (t.startsWith("/docs")) {
      const [path, hash] = t.split("#");
      const name = path.replace(/^\/docs\/?/, "").replace(/\/$/, "") || "index";
      const target = pages.get(name);
      if (!target) bad(page, t, "no such docs page");
      else if (hash && !target.headings.has(hash)) bad(page, t, `no heading "${hash}" on ${name}`);
    } else if (t.startsWith(REPO_URL)) {
      const rest = t.slice(REPO_URL.length);
      const form = rest.match(/^issues\/new\?(.*)$/);
      const blob = rest.match(/^(?:blob|tree)\/main\/([^#?]*)/);
      if (form) {
        const tpl = new URLSearchParams(form[1]).get("template");
        if (tpl && !existsSync(join(repo, ".github/ISSUE_TEMPLATE", tpl))) bad(page, t, `no .github/ISSUE_TEMPLATE/${tpl}`);
      } else if (blob) {
        const p = decodeURIComponent(blob[1]).replace(/\/$/, "");
        if (p && !existsSync(join(repo, p))) bad(page, t, `no ${p} in the repository`);
      }
    } else if (/^[a-z][a-z0-9+.-]*:/i.test(t) || t.startsWith("//")) {
      // another site, or mailto: not fetched
    } else if (t.startsWith("/")) {
      // a page of the app itself (/judges, /watch?...): not part of the docs
    } else {
      const p = resolve(content, t.split("#")[0].split("?")[0]);
      if (!existsSync(p) && !pages.has(t.replace(/\.mdx$/, ""))) bad(page, t, "relative link to a file that does not exist");
    }
  }
}

const meta = JSON.parse(readFileSync(join(content, "meta.json"), "utf8"));
const listed = meta.pages.filter((p) => !p.startsWith("---"));
for (const p of listed) if (!pages.has(p)) bad("meta", p, "listed in meta.json but there is no such page");
for (const p of pages.keys()) if (!listed.includes(p)) bad("meta", p, "a page that meta.json does not list");

const n = [...pages.values()].length;
if (problems.length) {
  console.error(`Docs link check failed (${problems.length}):\n  ${problems.join("\n  ")}`);
  process.exit(1);
}
console.log(`Docs link check: ${n} pages, every internal and repository link resolves.`);
