// Writes dist/sitemap.xml: the site's public pages and every docs page (apps/docs/content/docs/*.mdx), each at its
// canonical address (src/lib/sitemap.ts). Runs after `vite build`, as part of `pnpm build`; public/robots.txt points to it.
import { readdirSync, writeFileSync } from "node:fs";
import { sitemapUrls, sitemapXml } from "../src/lib/sitemap.ts";

const web = new URL("../", import.meta.url);
const docs = readdirSync(new URL("../docs/content/docs/", web))
  .filter((f) => f.endsWith(".mdx"))
  .map((f) => f.slice(0, -".mdx".length))
  .sort();
const urls = sitemapUrls(docs);
writeFileSync(new URL("dist/sitemap.xml", web), sitemapXml(urls));
console.log(`sitemap: ${urls.length} addresses`);
