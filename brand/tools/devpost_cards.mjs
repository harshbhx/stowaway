// Makes the Devpost gallery images and the README chart from HTML, with Playwright.
//   node brand/tools/devpost_cards.mjs            (all)
//   node brand/tools/devpost_cards.mjs 2 chart    (only some: 1 2 3 4 chart)
// Numbers are read from results/facts.json and JUDGE.md, never typed in.
// Playwright is resolved from apps/web of the main checkout (its Chromium is installed);
// set PLAYWRIGHT_FROM to the path of another package.json to use a different copy.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const pwFrom = process.env.PLAYWRIGHT_FROM
  || 'C:/Users/Harshu/Code/hackathons/2026/12-reltaeee/stowaway/apps/web/package.json';
const { chromium } = createRequire(pwFrom)('@playwright/test');

const url = (...p) => pathToFileURL(path.join(root, ...p)).href;
const facts = JSON.parse(fs.readFileSync(path.join(root, 'results', 'facts.json'), 'utf8')).facts;
const F = (k) => facts[k].shown;
const judge = fs.readFileSync(path.join(root, 'JUDGE.md'), 'utf8');
const verifyBlock = judge
  .split('<!-- verify:start -->')[1].split('<!-- verify:end -->')[0]
  .replace(/```text\n?/, '').replace(/```\s*$/, '').trim();

const FONTS = `
@font-face{font-family:'Inter';src:url('${url('brand/fonts/Inter-Latin-Variable.woff2')}') format('woff2');font-weight:100 900;font-style:normal}
@font-face{font-family:'Geist Mono';src:url('${url('brand/fonts/GeistMono-Latin-Variable.woff2')}') format('woff2');font-weight:100 900}
`;
const BASE = `${FONTS}
*{box-sizing:border-box;margin:0;padding:0}
:root{--canvas:#010102;--s1:#0F1011;--s2:#141516;--s3:#18191A;--line:#23252A;--line2:#34343A;--ink:#F7F8F8;--muted:#D0D6E0;--subtle:#8A8F98;--accent:#5E6AD2;--accent2:#828FFF;--green:#4CC38A;--amber:#F2C94C}
html,body{background:var(--canvas);color:var(--ink);font-family:'Inter',sans-serif;font-feature-settings:'cv11','ss03';-webkit-font-smoothing:antialiased}
.mono{font-family:'Geist Mono',monospace}
.page{position:relative;overflow:hidden;background:var(--canvas)}
.light{position:absolute;pointer-events:none;border-radius:50%;background:radial-gradient(closest-side,rgba(94,106,210,.30),rgba(94,106,210,0))}
.eyebrow{font:600 26px 'Geist Mono',monospace;color:var(--accent2);letter-spacing:.02em}
.frame{background:var(--s1);border:1.5px solid var(--line2);border-radius:18px;overflow:hidden;box-shadow:0 30px 80px rgba(0,0,0,.6),0 0 0 1px rgba(255,255,255,.03) inset}
.frame img{display:block}
.brand{display:flex;align-items:center;gap:18px;font:700 30px 'Inter';letter-spacing:.06em}
.brand img{width:64px;height:64px}
`;

const page = (w, h, css, body) =>
  `<!doctype html><html><head><meta charset="utf-8"><style>${BASE}body{width:${w}px;height:${h}px}${css}</style></head><body><div class="page" style="width:${w}px;height:${h}px">${body}</div></body></html>`;

const brand = `<div class="brand"><img src="${url('brand/logo/mark-dark.svg')}" alt="">STOWAWAY</div>`;

// ---------- the chart (images 2 and the README graphic) ----------
const rows = [
  { key: 'graph', label: 'The graph', sub: 'routes learned in Relate', hero: true },
  { key: 'neighbour', label: 'Neighbour rule', sub: 'no routes' },
  { key: 'size', label: 'Size rule', sub: 'no routes' },
  { key: 'shuffled', label: 'Shuffled routes', sub: 'wrong edges' },
];
const val = (k, y) => F(`${k === 'graph' ? 'graph_p100' : k === 'shuffled' ? 'shuffled' : k + '_p100'}_${y}`);
// Counted squares: 10 squares = 10 hits per 100 picks, each square one hit; the last is cut to the fraction.
function squares(v, hero, sq, gap) {
  const n = parseFloat(v);
  let out = '';
  for (let i = 0; i < 10; i++) {
    const fill = Math.max(0, Math.min(1, n - i));
    const col = hero ? 'var(--accent)' : '#5a5f69';
    out += `<span style="display:inline-block;width:${sq}px;height:${sq}px;margin-right:${gap}px;border-radius:${Math.round(sq / 7)}px;border:1.5px solid ${fill ? col : 'var(--line2)'};background:linear-gradient(90deg,${col} ${fill * 100}%,transparent ${fill * 100}%)"></span>`;
  }
  return out;
}
function panel(y, o) {
  const { sq, gap, numPx, labPx, subPx, rowH, titlePx } = o;
  return `<div style="flex:1"><div style="font:600 ${titlePx}px 'Geist Mono',monospace;color:var(--subtle);margin-bottom:${Math.round(rowH * .18)}px;letter-spacing:.02em">As of ${y}</div>
  ${rows.map((r) => `<div style="height:${rowH}px;display:flex;align-items:center;gap:${o.gapCol}px;border-top:1px solid var(--line)">
    <div style="width:${o.labW}px"><div style="font:${r.hero ? 700 : 500} ${labPx}px 'Inter';color:${r.hero ? 'var(--ink)' : 'var(--muted)'};letter-spacing:-.01em">${r.label}</div>${o.sub ? `<div style="font:400 ${subPx}px 'Inter';color:var(--subtle);margin-top:2px">${r.sub}</div>` : ''}</div>
    <div style="flex:1;white-space:nowrap">${squares(val(r.key, y), r.hero, sq, gap)}</div>
    <div class="mono" style="width:${numPx * 3.2}px;text-align:right;font:${r.hero ? 700 : 500} ${r.hero ? numPx * 1.18 : numPx}px 'Geist Mono';color:${r.hero ? 'var(--accent2)' : 'var(--muted)'};font-variant-numeric:tabular-nums">${val(r.key, y)}</div>
  </div>`).join('')}</div>`;
}
const chart = (o) => `<div style="display:flex;gap:${o.panelGap}px">${panel(1990, o)}${panel(2000, o)}</div>
<div style="margin-top:${o.foot}px;font:400 ${o.footPx}px 'Inter';color:var(--subtle)">Each square is one hit in 100 picks. Hits per 100 picks in each place's top 100, over ${F('places_scored')} places, graded on the ten years after the cut.</div>`;

const cards = {
  // 1 ---------------------------------------------------------------
  '1-hook': () => ({ w: 1920, h: 1280, html: page(1920, 1280, `
    .h1{font:700 104px/1.04 'Inter';letter-spacing:-.035em}
    .fact{border-top:1.5px solid var(--line2);padding-top:20px}
    .fact b{display:block;font:700 62px 'Inter';letter-spacing:-.02em;font-variant-numeric:tabular-nums}
    .fact span{font:400 27px 'Inter';color:var(--subtle)}
    `, `
    <div class="light" style="left:700px;top:520px;width:1500px;height:1100px"></div>
    <div style="position:absolute;left:96px;top:84px">${brand}</div>
    <div style="position:absolute;left:96px;top:230px;width:1000px"><div class="h1">Which foreign species could turn up in your country next?</div>
      <div style="margin-top:44px;font:400 36px/1.4 'Inter';color:var(--muted);width:880px">A graph learns the routes species travel between places, and ranks the ones most likely to be recorded next, with the route behind each name.</div></div>
    <div style="position:absolute;left:96px;bottom:92px;width:1000px;display:grid;grid-template-columns:repeat(3,1fr);gap:36px">
      <div class="fact"><b>${F('records')}</b><span>first records</span></div>
      <div class="fact"><b>${F('places')}</b><span>places</span></div>
      <div class="fact"><b style="font-size:46px;line-height:76px">In a tab</b><span>runs in your browser tab</span></div></div>
    <div class="frame" style="position:absolute;left:1120px;top:110px;width:704px;height:560px"><img src="${url('docs/media/landing.png')}" style="width:1300px;margin-left:-323px;margin-top:-90px"></div>
    <div class="frame" style="position:absolute;left:1120px;top:700px;width:704px;height:420px;border-color:#4a4e8a"><img src="${url('docs/media/watch.png')}" style="width:1334px;margin-left:-243px;margin-top:-463px"></div>
  `)}),
  // 2 ---------------------------------------------------------------
  '2-graph-vs-no-graph': () => ({ w: 1920, h: 1280, html: page(1920, 1280, ``, `
    <div class="light" style="left:300px;top:-500px;width:1400px;height:900px"></div>
    <div style="position:absolute;left:96px;top:84px;width:1728px;display:flex;justify-content:space-between;align-items:flex-start">
      <div><div class="eyebrow">THE BACK-TEST</div><div style="font:700 96px/1.05 'Inter';letter-spacing:-.035em;margin-top:18px">With the graph, and without it</div></div>
      <div style="margin-top:16px;border:2px solid var(--green);color:var(--green);border-radius:14px;padding:16px 26px;font:700 30px/1.25 'Inter';text-align:center">Pre-registered<br>Passed</div></div>
    <div style="position:absolute;left:96px;top:380px;width:1728px">${chart({ sq: 34, gap: 6, numPx: 46, labPx: 34, subPx: 22, rowH: 122, titlePx: 30, labW: 250, gapCol: 22, panelGap: 80, sub: true, foot: 26, footPx: 24 })}</div>
    <div style="position:absolute;left:96px;bottom:84px;width:1728px;border:1.5px solid var(--line2);background:var(--s1);border-radius:18px;padding:34px 44px;display:flex;align-items:center;gap:40px">
      <div style="font:700 28px 'Geist Mono';color:var(--amber);white-space:nowrap">2000 to 2004</div>
      <div style="font:500 40px/1.3 'Inter';letter-spacing:-.015em">The graph put the Asian tiger mosquito first on Spain's insect list. Spain recorded it in 2004.</div></div>
  `)}),
  // 3 ---------------------------------------------------------------
  '3-how-it-uses-relate': () => {
    const node = (x, y, c, t, s) => `<g><circle cx="${x}" cy="${y}" r="${s}" fill="${c}"/><text x="${x}" y="${y + s + 34}" text-anchor="middle" fill="#D0D6E0" font-family="Geist Mono" font-size="24" font-weight="600">${t}</text></g>`;
    const svg = `<svg width="1000" height="440" viewBox="0 0 1000 440">
      <defs><marker id="a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="#828FFF"/></marker><marker id="g" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="#8A8F98"/></marker></defs>
      <circle cx="100" cy="190" r="54" fill="#F2994A"/>
      <circle cx="500" cy="190" r="48" fill="#0F1011" stroke="#F7F8F8" stroke-width="4"/>
      <circle cx="900" cy="190" r="48" fill="#5E6AD2"/>
      <path d="M158 190 L440 190" stroke="#8A8F98" stroke-width="3" marker-end="url(#g)"/>
      <path d="M548 190 L842 190" stroke="#828FFF" stroke-width="8" marker-end="url(#a)"/>
      <path d="M100 262 C 100 420, 900 420, 900 262" stroke="#3f4388" stroke-width="3" fill="none" stroke-dasharray="3 10" stroke-linecap="round"/>
      <g font-family="Geist Mono" font-size="25" text-anchor="middle">
        <text x="299" y="160" fill="#8A8F98">RECORDED_IN</text>
        <text x="695" y="160" fill="#828FFF" font-weight="700" font-size="30">ROUTE</text></g>
      <g font-family="Inter" font-size="24" text-anchor="middle" fill="#8A8F98">
        <text x="299" y="232">first record</text>
        <text x="695" y="232">learned in Cypher</text>
        <text x="500" y="352" fill="#B7BCFF">next record?</text></g>
      <g font-family="Geist Mono" font-size="28" font-weight="600" text-anchor="middle" fill="#F7F8F8">
        <text x="100" y="86">Species</text><text x="500" y="86">Place</text><text x="900" y="86">Place</text></g>
    </svg>`;
    const chip = (big, small) => `<div style="flex:1;border-top:1.5px solid var(--line2);padding-top:18px"><div style="font:700 50px 'Inter';letter-spacing:-.02em">${big}</div><div style="font:400 26px/1.3 'Inter';color:var(--subtle);margin-top:6px">${small}</div></div>`;
    return { w: 1920, h: 1280, html: page(1920, 1280, ``, `
    <div class="light" style="left:900px;top:-300px;width:1300px;height:900px"></div>
    <div style="position:absolute;left:96px;top:84px"><div class="eyebrow">HOW IT USES RELATE</div><div style="font:700 92px/1.05 'Inter';letter-spacing:-.035em;margin-top:18px">The graph does the work, in your tab</div></div>
    <div style="position:absolute;left:96px;top:310px;width:1000px">${svg}
      <div style="font:400 28px/1.4 'Inter';color:var(--muted);margin-top:30px;width:900px">${F('records')} first records link species to places. Cypher learns the ROUTE edges between places, and ranks what comes next.</div></div>
    <div class="frame" style="position:absolute;left:1190px;top:340px;width:634px;height:540px"><img src="${url('docs/media/trail.png')}" style="width:634px"></div>
    <div style="position:absolute;left:1190px;top:896px;width:634px;font:500 24px/1.35 'Inter';color:var(--subtle)">Every lookup the agent makes stays in the graph as a ToolCall node.</div>
    <div style="position:absolute;left:96px;bottom:84px;width:1728px;display:flex;gap:44px">
      ${chip('Relate WebAssembly', 'The graph builds and answers inside the browser tab. No server.')}
      ${chip('13 tools, and MCP', 'The agent&rsquo;s tools are Relate queries. The same tools run as an MCP server.')}
      ${chip('ToolCall provenance', 'Each answer links to the lookups that made it.')}</div>
  `)}; },
  // 4 ---------------------------------------------------------------
  '4-check-it-yourself': () => {
    const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const lines = verifyBlock.split('\n');
    const last = lines.length - 1;
    const body = lines.map((l, i) => {
      if (i === last) return `<div style="font:700 42px/1.4 'Geist Mono';color:var(--green);margin-top:6px">${esc(l)}</div>`;
      if (/^\S/.test(l)) return `<div style="color:var(--subtle);font-weight:600;margin-top:6px">${esc(l)}</div>`;
      if (l.trim() === '') return '<div style="height:6px"></div>';
      return `<div style="color:#c4cad4">${esc(l).replace(/^(\s+)ok(\s)/, '$1<span style="color:var(--green)">ok</span>$2')}</div>`;
    }).join('');
    return { w: 1920, h: 1280, html: page(1920, 1280, ``, `
    <div class="light" style="left:-300px;top:700px;width:1300px;height:900px"></div>
    <div style="position:absolute;left:96px;top:84px"><div class="eyebrow">CHECK IT YOURSELF</div><div style="font:700 88px/1.05 'Inter';letter-spacing:-.035em;margin-top:14px">Re-run the test in about a minute</div></div>
    <div class="frame" style="position:absolute;left:96px;top:290px;width:1728px;padding:26px 44px 22px;font:400 20.5px/1.3 'Geist Mono'">
      <div style="font:600 36px 'Geist Mono';color:var(--ink);margin-bottom:10px"><span style="color:var(--accent2)">$</span> stowaway verify</div><div style="white-space:pre">${body}</div></div>
    <div style="position:absolute;left:96px;bottom:84px;width:1728px;display:flex;gap:44px">
      <div style="flex:1;border-top:1.5px solid var(--line2);padding-top:16px"><div class="mono" style="font:700 36px 'Geist Mono'">JUDGE.md</div><div style="font:400 25px 'Inter';color:var(--subtle);margin-top:4px">One page for judges</div></div>
      <div style="flex:1.25;border-top:1.5px solid var(--line2);padding-top:16px"><div class="mono" style="font:700 36px 'Geist Mono'">relatedb/relate#1227</div><div style="font:400 25px 'Inter';color:var(--subtle);margin-top:4px">A hang in Relate itself, found and fixed</div></div>
      <div style="flex:1;border-top:1.5px solid var(--accent);padding-top:16px"><div class="mono" style="font:700 36px 'Geist Mono';color:var(--accent2)">stowaway.byharsh.cv</div><div style="font:400 25px 'Inter';color:var(--subtle);margin-top:4px">Live, no account</div></div></div>
  `)}; },
  // README chart ----------------------------------------------------
  chart: () => ({ w: 1600, h: 700, out: 'docs/media/graph-vs-no-graph.png', html: page(1600, 700, ``, `
    <div class="light" style="left:300px;top:-420px;width:1100px;height:700px"></div>
    <div style="position:absolute;left:64px;top:48px;width:1472px;display:flex;justify-content:space-between;align-items:center">
      <div style="font:700 56px/1.1 'Inter';letter-spacing:-.03em">With the graph, and without it</div>
      <div style="border:2px solid var(--green);color:var(--green);border-radius:12px;padding:10px 20px;font:700 24px 'Inter';white-space:nowrap">Pre-registered, passed</div></div>
    <div style="position:absolute;left:64px;top:160px;width:1472px">${chart({ sq: 30, gap: 5, numPx: 38, labPx: 28, subPx: 0, rowH: 92, titlePx: 24, labW: 220, gapCol: 16, panelGap: 64, sub: false, foot: 20, footPx: 21 })}</div>
  `) }),
};

const want = process.argv.slice(2);
const names = Object.keys(cards).filter((n) => !want.length || want.some((w) => n === w || n.startsWith(w + '-')));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sw-cards-'));
const browser = await chromium.launch();
for (const n of names) {
  const c = cards[n]();
  const f = path.join(tmp, n + '.html');
  fs.writeFileSync(f, c.html);
  const pg = await browser.newPage({ viewport: { width: c.w, height: c.h }, deviceScaleFactor: 1 });
  await pg.goto(pathToFileURL(f).href);
  await pg.evaluate(() => document.fonts.ready);
  await pg.waitForLoadState('load');
  const out = path.join(root, c.out || `docs/media/devpost/${n}.png`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  await pg.screenshot({ path: out });
  await pg.close();
  console.log(path.relative(root, out), (fs.statSync(out).size / 1024).toFixed(0) + ' KB');
}
await browser.close();
fs.rmSync(tmp, { recursive: true, force: true });
