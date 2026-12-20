import { describe, expect, it } from "vitest";
import { sitemapUrls, sitemapXml } from "./sitemap";

describe("sitemapUrls", () => {
  const urls = sitemapUrls(["index", "quickstart", "limits"]);

  it("lists the start page, the public pages once each, and every docs page", () => {
    expect(urls[0]).toBe("https://stowaway.byharsh.cv/");
    expect(urls).toContain("https://stowaway.byharsh.cv/scorecard");
    expect(urls).toContain("https://stowaway.byharsh.cv/map");
    expect(urls).toContain("https://stowaway.byharsh.cv/docs");
    expect(urls).toContain("https://stowaway.byharsh.cv/docs/quickstart");
    expect(new Set(urls).size).toBe(urls.length);
  });

  it("leaves out second addresses and pages that only show what this browser kept", () => {
    expect(urls).not.toContain("https://stowaway.byharsh.cv/routes");
    expect(urls).not.toContain("https://stowaway.byharsh.cv/shortlist");
    expect(urls).not.toContain("https://stowaway.byharsh.cv/trail");
  });
});

describe("sitemapXml", () => {
  it("writes one <url> per address, escaped", () => {
    const xml = sitemapXml(["https://example.org/", "https://example.org/a&b"]);
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">')).toBe(true);
    expect(xml.match(/<url>/g)).toHaveLength(2);
    expect(xml).toContain("<loc>https://example.org/a&amp;b</loc>");
  });
});
