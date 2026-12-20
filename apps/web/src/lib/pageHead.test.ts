import { describe, expect, it } from "vitest";
import { PAGES, canonicalUrl, pageName } from "./pageHead";

describe("pageName", () => {
  it("names each page, and leaves the start page its full title", () => {
    expect(pageName("/")).toBeNull();
    expect(pageName("/watch")).toBe("Watch list");
    expect(pageName("/watch/")).toBe("Watch list");
    expect(pageName("/s/81")).toBe("Watch list");
    expect(pageName("/nowhere")).toBe("Page not found");
  });
});

describe("canonicalUrl", () => {
  it("is the page's own address on the live site, not the start page's", () => {
    expect(canonicalUrl("/")).toBe("https://stowaway.byharsh.cv/");
    expect(canonicalUrl("/scorecard")).toBe("https://stowaway.byharsh.cv/scorecard");
    expect(canonicalUrl("/ask/")).toBe("https://stowaway.byharsh.cv/ask");
  });

  it("sends the two addresses of one page to one", () => {
    expect(canonicalUrl("/routes")).toBe("https://stowaway.byharsh.cv/map");
    expect(canonicalUrl("/s/81")).toBe("https://stowaway.byharsh.cv/watch");
  });

  it("gives a page that doesn't exist no canonical address", () => {
    expect(canonicalUrl("/nowhere")).toBeNull();
  });

  it("covers every named page", () => {
    for (const path of Object.keys(PAGES)) expect(canonicalUrl(path)).toMatch(/^https:\/\/stowaway\.byharsh\.cv\/[a-z]+$/);
  });
});
