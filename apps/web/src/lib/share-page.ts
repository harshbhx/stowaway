// Shared links that preview their own list. Link previews are drawn by crawlers that run no script, so
// the app's one page can't say which list a link opens. Each place therefore gets a small static page,
// /s/<id>, with that place's preview card and words in its meta tags (public/og/, made from the sealed
// forecast by scripts/share-cards.mjs), which sends a visitor straight on to the list itself. No server
// is involved: the pages are files written at build time (scripts/share-pages.mjs).

export interface ShareIndex {
  source: string;
  sha256: string;
  sealedOn: string;
  /** The year today's lists are "as of" (quick.json's asOf). */
  asOf: number;
  places: Record<string, { name: string; title: string; description: string; alt: string }>;
}

/** The link the share buttons copy for a place's list of today, all species. */
export const sharePath = (id: number | string) => `/s/${id}`;
/** Where that link sends a visitor. */
export const listPath = (id: number | string, asOf: number) => `/watch?place=${id}&year=${asOf}&group=all`;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The whole static page for one place, or null if the sealed forecast has no list for it. */
export function sharePage(id: string, index: ShareIndex, origin: string): string | null {
  const p = index.places[id];
  if (!p) return null;
  const to = listPath(id, index.asOf);
  const meta: [string, string, string][] = [
    ["name", "description", p.description],
    ["property", "og:type", "website"],
    ["property", "og:site_name", "STOWAWAY"],
    ["property", "og:title", p.title],
    ["property", "og:description", p.description],
    ["property", "og:url", `${origin}${sharePath(id)}`],
    ["property", "og:image", `${origin}/og/place-${id}.png`],
    ["property", "og:image:width", "1200"],
    ["property", "og:image:height", "630"],
    ["property", "og:image:alt", p.alt],
    ["name", "twitter:card", "summary_large_image"],
    ["name", "twitter:title", p.title],
    ["name", "twitter:description", p.description],
    ["name", "twitter:image", `${origin}/og/place-${id}.png`],
    ["name", "twitter:image:alt", p.alt],
  ];
  return [
    "<!doctype html>",
    '<html lang="en">',
    "<head>",
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${esc(p.title)}</title>`,
    ...meta.map(([k, n, v]) => `<meta ${k}="${n}" content="${esc(v)}">`),
    '<link rel="icon" href="/favicon.svg" type="image/svg+xml">',
    `<meta http-equiv="refresh" content="0; url=${esc(to)}">`,
    `<script>location.replace(${JSON.stringify(to)})</script>`,
    '<style>body{margin:0;background:#010102;color:#D0D6E0;font:16px/1.5 Inter,system-ui,sans-serif;display:grid;place-items:center;min-height:100vh}a{color:#828FFF}</style>',
    "</head>",
    `<body><p>Opening <a href="${esc(to)}">${esc(p.name)}&rsquo;s list</a>.</p></body>`,
    "</html>",
    "",
  ].join("\n");
}
