import { describe, expect, it } from "vitest";
import { atomFeed, esc, feedScope, handleFeed, NOT_A_CONFIRMATION, readSignals, type Signal } from "../../worker/feeds";

// A small strict XML reader: enough to prove the document is well-formed (one root, matched tags, quoted unique
// attributes, only the five predefined entities, no stray < or &) and to look at the Atom elements.
interface El { name: string; attrs: Record<string, string>; kids: El[]; text: string }
function parseXml(xml: string): El {
  let i = 0;
  const fail = (m: string): never => { throw new Error(`${m} at ${i}: ${xml.slice(Math.max(0, i - 20), i + 20)}`); };
  const decode = (s: string) => {
    if (/&(?!(amp|lt|gt|quot|apos);)/.test(s)) fail("bad entity");
    if (/[<>]/.test(s) && !/^[^<]*$/.test(s)) fail("raw < in text");
    // eslint-disable-next-line no-control-regex
    if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(s)) fail("control character");
    return s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
  };
  const decl = /^<\?xml version="1\.0" encoding="utf-8"\?>\n/.exec(xml);
  if (!decl) fail("no declaration");
  i = decl![0].length;
  const stack: El[] = [];
  let root: El | null = null;
  while (i < xml.length) {
    if (xml[i] === "<") {
      const close = /^<\/([A-Za-z][\w:.-]*)>/.exec(xml.slice(i));
      if (close) {
        const top = stack.pop();
        if (!top || top.name !== close[1]) fail("mismatched close");
        i += close[0].length;
        continue;
      }
      const open = /^<([A-Za-z][\w:.-]*)((?:\s+[\w:.-]+="[^"<&]*(?:&(?:amp|lt|gt|quot|apos);[^"<&]*)*")*)\s*(\/?)>/.exec(xml.slice(i));
      if (!open) return fail("bad tag");
      const attrs: Record<string, string> = {};
      for (const a of open![2].matchAll(/([\w:.-]+)="([^"]*)"/g)) {
        if (a[1] in attrs) fail("duplicate attribute");
        attrs[a[1]] = decode(a[2]);
      }
      const el: El = { name: open![1], attrs, kids: [], text: "" };
      if (stack.length) stack[stack.length - 1].kids.push(el);
      else if (root) fail("second root");
      else root = el;
      if (!open![3]) stack.push(el);
      i += open![0].length;
    } else {
      const next = xml.indexOf("<", i);
      const text = decode(xml.slice(i, next < 0 ? xml.length : next));
      if (stack.length) stack[stack.length - 1].text += text;
      else if (text.trim()) fail("text outside root");
      i = next < 0 ? xml.length : next;
    }
  }
  if (stack.length || !root) fail("unclosed element");
  return root!;
}
const kid = (e: El, n: string) => e.kids.filter((k) => k.name === n);
const RFC3339 = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;

const sig = (o: Partial<Signal> = {}): Signal => ({
  place: 10, placeName: "United Arab Emirates", country: "AE", taxon: 6178, scientific: "Aedes albopictus", common: "Asian tiger mosquito",
  rank: 1, list: "insects", firstDate: "2026-03-02", recordsSince2024: 2, gbifSearch: "https://www.gbif.org/occurrence/search?taxon_key=1651430&country=AE&year=2024,*", ...o,
});
const RAN = "2026-12-09T09:23:36+00:00";

describe("esc", () => {
  it("escapes the five characters and drops forbidden control characters", () => {
    expect(esc(`a&b<c>"d"'e'\u0001\u0008f`)).toBe("a&amp;b&lt;c&gt;&quot;d&quot;&apos;e&apos;f");
  });
});

describe("atomFeed", () => {
  const signals = [sig(), sig({ taxon: 2, scientific: "Psidium guajava", common: "Guava", rank: 4, list: "plants", firstDate: "2025-12-29", recordsSince2024: 1 }), sig({ taxon: 3, scientific: "Rattus <&> \"x\"", common: null, firstDate: "2026-05-01" })];
  const root = parseXml(atomFeed(signals, RAN, { scope: 10, placeName: "United Arab Emirates" }));

  it("is well-formed Atom 1.0 with the required feed elements", () => {
    expect(root.name).toBe("feed");
    expect(root.attrs.xmlns).toBe("http://www.w3.org/2005/Atom");
    for (const n of ["id", "title", "updated"]) expect(kid(root, n)).toHaveLength(1);
    expect(kid(root, "updated")[0].text).toMatch(RFC3339);
    expect(kid(root, "author")[0].kids.find((k) => k.name === "name")?.text).toBe("STOWAWAY");
    expect(kid(root, "link").some((l) => l.attrs.rel === "self" && l.attrs.href === "https://stowaway.byharsh.cv/feeds/10.xml")).toBe(true);
    expect(kid(root, "subtitle")[0].text).toContain(NOT_A_CONFIRMATION);
  });

  it("has one entry per signal, newest first, each with the required entry elements", () => {
    const entries = kid(root, "entry");
    expect(entries).toHaveLength(3);
    expect(entries.map((e) => kid(e, "updated")[0].text.slice(0, 10))).toEqual(["2026-05-01", "2026-03-02", "2025-12-29"]);
    const ids = entries.map((e) => kid(e, "id")[0].text);
    expect(new Set(ids).size).toBe(3);
    for (const e of entries) {
      for (const n of ["id", "title", "updated"]) expect(kid(e, n)).toHaveLength(1);
      expect(kid(e, "updated")[0].text).toMatch(RFC3339);
      expect(kid(e, "summary").length + kid(e, "content").length).toBeGreaterThan(0);
      expect(kid(e, "link").some((l) => l.attrs.rel === "alternate" && l.attrs.href.startsWith("https://stowaway.byharsh.cv/species?taxon="))).toBe(true);
      expect(kid(e, "link").some((l) => l.attrs.rel === "related" && l.attrs.href.startsWith("https://www.gbif.org/"))).toBe(true);
      expect(kid(e, "summary")[0].text).toContain(NOT_A_CONFIRMATION);
    }
  });

  it("names species, country, date, rank and the sealed list, and escapes everything", () => {
    const first = kid(root, "entry")[1];
    const text = kid(first, "summary")[0].text;
    expect(kid(first, "title")[0].text).toBe("Asian tiger mosquito (Aedes albopictus): GBIF record in United Arab Emirates, 2 Mar 2026");
    expect(text).toContain("rank 1 on the insects list");
    expect(text).toContain("dated 2 Mar 2026");
    expect(kid(first, "link")[0].attrs.href).toBe("https://stowaway.byharsh.cv/species?taxon=6178&year=2023");
    expect(kid(first, "link")[1].attrs.href).toContain("taxon_key=1651430&country=AE&year=2024,*");
    expect(kid(kid(root, "entry")[0], "title")[0].text).toContain('Rattus <&> "x"');
  });

  it("is a valid empty feed when a place has no signals, and the all-places feed has its own address", () => {
    const empty = parseXml(atomFeed([], RAN, { scope: 80, placeName: "Hawaii" }));
    expect(kid(empty, "entry")).toHaveLength(0);
    expect(kid(empty, "title")[0].text).toBe("STOWAWAY early signals: Hawaii");
    const all = parseXml(atomFeed(signals, RAN, { scope: "all" }));
    expect(kid(all, "link").find((l) => l.attrs.rel === "self")?.attrs.href).toBe("https://stowaway.byharsh.cv/feeds/all.xml");
  });
});

describe("feedScope", () => {
  it("takes /feeds/all.xml and /feeds/<id>.xml only", () => {
    expect(feedScope("/feeds/all.xml")).toBe("all");
    expect(feedScope("/feeds/80.xml")).toBe(80);
    for (const bad of ["/feeds/0.xml", "/feeds/-1.xml", "/feeds/80.xml/x", "/feeds/a.xml", "/feeds/80", "/feeds/", "/feeds/../x.xml"]) expect(feedScope(bad)).toBeNull();
  });
});

describe("readSignals", () => {
  it("keeps complete signals and skips the rest", () => {
    const good = { place: 10, placeName: "UAE", country: "AE", taxon: 1, scientific: "A b", common: "", rank: 1, list: "plants", firstDate: "2025-01-02", gbifSearch: "https://www.gbif.org/x" };
    const r = readSignals({ ranAt: RAN, signals: [good, { ...good, gbifSearch: "http://evil.example/" }, { ...good, firstDate: "soon" }, null] });
    expect(r?.signals).toHaveLength(1);
    expect(r?.signals[0].common).toBeNull();
    expect(readSignals({ nope: 1 })).toBeNull();
  });
});

describe("handleFeed (fake KV)", () => {
  const full = { ranAt: RAN, signals: [sig(), sig({ place: 11, placeName: "Belgium", taxon: 9, scientific: "Gambusia holbrooki", common: "Eastern mosquitofish", country: "BE" })] };
  const kv = (value: string | null, fail = false) => ({ get: async () => { if (fail) throw new Error("down"); return value; }, put: async () => { throw new Error("must not write"); } });
  const places = async () => [{ id: 10, name: "United Arab Emirates" }, { id: 80, name: "Hawaii" }];
  const call = (path: string, k = kv(JSON.stringify(full)), method = "GET") => handleFeed(new Request(`https://stowaway.byharsh.cv${path}`, { method }), { kv: k, places });

  it("serves one place's feed, with an hour of caching", async () => {
    const res = await call("/feeds/10.xml");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("application/atom+xml");
    expect(res.headers.get("cache-control")).toContain("s-maxage=3600");
    const root = parseXml(await res.text());
    expect(kid(root, "entry")).toHaveLength(1);
  });
  it("serves every place on all.xml, and an empty feed for a known place with no signals", async () => {
    expect(kid(parseXml(await (await call("/feeds/all.xml")).text()), "entry")).toHaveLength(2);
    const hawaii = await call("/feeds/80.xml");
    expect(hawaii.status).toBe(200);
    expect(kid(parseXml(await hawaii.text()), "entry")).toHaveLength(0);
  });
  it("answers 404 for an unknown place or path, 405 for a POST, and 503 (retry later) when KV has nothing or is down", async () => {
    expect((await call("/feeds/999.xml")).status).toBe(404);
    expect((await call("/feeds/x.xml")).status).toBe(404);
    expect((await call("/feeds/10.xml", kv(null))).status).toBe(503);
    expect((await call("/feeds/10.xml", kv(null, true))).status).toBe(503);
    expect((await call("/feeds/10.xml", kv("not json"))).status).toBe(503);
    expect((await call("/feeds/10.xml", kv(JSON.stringify(full)), "POST")).status).toBe(405);
  });
});
