// The sitemap search engines read (dist/sitemap.xml, written by scripts/sitemap.mjs at build; robots.txt points
// to it): the start page, the public pages and every docs page, each at its canonical address.
import { PAGES, SITE, canonicalUrl } from "./pageHead.ts";

/** Pages that only show what this browser has kept (the shortlist, the agent's trail): nothing for a crawler. */
const PRIVATE = new Set(["/shortlist", "/trail"]);

/** Every address in the sitemap; `docs` are the docs pages' slugs ("index" is /docs itself). */
export function sitemapUrls(docs: string[]): string[] {
  const urls = [`${SITE}/`];
  for (const path of Object.keys(PAGES)) {
    const url = canonicalUrl(path);
    if (url && !PRIVATE.has(path) && !urls.includes(url)) urls.push(url);
  }
  for (const slug of docs) urls.push(slug === "index" ? `${SITE}/docs` : `${SITE}/docs/${slug}`);
  return urls;
}

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function sitemapXml(urls: string[]): string {
  const body = urls.map((u) => `  <url><loc>${escape(u)}</loc></url>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}
