// "Run it yourself" (ui/runLink.ts): a page's query opens in the engine room with its parameters written in, and the
// address holds the query and numbers only.
import { describe, expect, it } from "vitest";
import { QUERIES } from "../engine/graph";
import { runItHref } from "./runLink";

const cypherOf = (href: string) => new URL(href, "https://x.test").searchParams.get("cypher") ?? "";

describe("runItHref", () => {
  it("writes the watch list's parameters into its Cypher and asks for that year's routes", () => {
    const href = runItHref({ name: "watchlist", query: QUERIES.watchlist, params: { place: 80, asOf: 2000, limit: 20, group: "insects", fine: null } })!;
    expect(href).toMatch(/^\/engine\?cypher=.*#console$/);
    const u = new URL(href, "https://x.test");
    expect(u.searchParams.get("routes")).toBe("2000");
    expect(u.searchParams.get("from")).toBe("watchlist");
    const text = cypherOf(href);
    expect(text).toContain("{id: 80}");
    expect(text).toContain("'insects'");
    // the code has every value written in; its comments still name the parameters they document
    expect(text.replace(/\/\/[^\n]*/g, "")).not.toMatch(/\$place|\$asOf|\$group/);
    expect(text).toMatch(/\/\/.*\$place/);
  });

  it("keeps a list of ids as numbers", () => {
    const href = runItHref({ name: "reveal", query: QUERIES.reveal, params: { place: 80, asOf: 2000, ids: [6178, 12, 7] } })!;
    expect(cypherOf(href)).toContain("[6178, 12, 7]");
  });

  it("asks for GBIF's records for the place a seen_in query looked at, and the genome for spreads_like", () => {
    expect(new URL(runItHref({ name: "seen_in", query: QUERIES.seen_in, params: { place: 67, ids: [1, 2] } })!, "https://x.test").searchParams.get("seen")).toBe("67");
    expect(new URL(runItHref({ name: "spreads_like", query: QUERIES.spreads_like, params: { id: 0, limit: 6 } })!, "https://x.test").searchParams.get("genome")).toBe("1");
  });

  it("gives no link for free text a visitor typed, so it never ends up in an address", () => {
    expect(runItHref({ name: "search_species", query: QUERIES.search_species, params: { text: "tiger mosquito", limit: 5 } })).toBeNull();
    expect(runItHref({ name: "watchlist", query: QUERIES.watchlist, params: { place: 80, asOf: 2000, limit: 20, group: "insects; MATCH (n) DETACH DELETE n", fine: null } })).toBeNull();
  });

  it("gives no link for a write, an empty query or one too long for an address", () => {
    expect(runItHref({ name: "console", query: "MATCH (n) DETACH DELETE n", params: {} })).toBeNull();
    expect(runItHref({ name: "list_sources", query: "", params: {} })).toBeNull();
    expect(runItHref({ name: "console", query: `MATCH (n) RETURN n // ${"x".repeat(7000)}`, params: {} })).toBeNull();
  });

  it("names only a query file as where it came from", () => {
    const href = runItHref({ name: "a b?", query: "MATCH (n:Region) RETURN count(n) AS n", params: {} })!;
    expect(new URL(href, "https://x.test").searchParams.get("from")).toBeNull();
  });
  it("asks for the Plan view when told to, and leaves it out otherwise", () => {
    const q = { name: "reveal", query: QUERIES.reveal, params: { place: 80, asOf: 2000, ids: [1, 2] } };
    expect(new URL(runItHref(q, "plan")!, "https://x.test").searchParams.get("view")).toBe("plan");
    expect(new URL(runItHref(q)!, "https://x.test").searchParams.get("view")).toBeNull();
    expect(runItHref({ ...q, params: { ...q.params, text: "typed by someone" } }, "plan")).toBeNull();
  });
});
