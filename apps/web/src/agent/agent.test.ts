// The agent's tools and the built-in planner, run against the same graph the site builds, in Node.
import { beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { nodeHost } from "../engine/nodeHost";
import { capsuleFor, findGroup, findPlace, parse, runPlanner, speciesWords, type PlaceName } from "./planner";
import { memoryShortlist } from "./shortlist";
import { runTool, type AgentEvent } from "./steps";
import { TOOL, TOOLS } from "./registry";
import { plainWords, ToolError, type Offer, type ToolContext } from "./tools";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const graphDir = `${root}apps/web/public/graph/`;
const places = JSON.parse(readFileSync(`${graphDir}places.json`, "utf8")) as (PlaceName & { iso2: string; records: number })[];
const byName = (n: string) => places.find((p) => p.name === n)!;

describe("reading a question", () => {
  it("finds the place, preferring the longest name and whole words", () => {
    expect(findPlace("What should India watch for next?", places)?.place.name).toBe("India");
    expect(findPlace("insects for the United Kingdom", places)?.place.name).toBe("United Kingdom");
    expect(findPlace("what will reach the UK", places)?.place.name).toBe("United Kingdom");
    expect(findPlace("is Nigeria at risk", places)?.place.name).toBe("Nigeria");
    expect(findPlace("tell us about Spain's list", places)?.place.name).toBe("Spain");
    expect(findPlace("tell us more", places)).toBeNull();
  });
  it("maps a year to the graph that knew nothing after it", () => {
    expect(capsuleFor(null)).toBe(2023);
    expect(capsuleFor(2000)).toBe(2000);
    expect(capsuleFor(1995)).toBe(1990);
    expect(capsuleFor(1975)).toBe(1980);
    expect(capsuleFor(2030)).toBe(2023);
  });
  it("reads the species group", () => {
    expect(findGroup("Which insects could reach Kenya?")).toBe("insects");
    expect(findGroup("weeds heading for Australia")).toBe("plants");
    expect(findGroup("what should Japan watch for")).toBeNull();
  });
  it("keeps only the words that could name a species", () => {
    expect(speciesWords("Where will the Asian tiger mosquito turn up next?", null)).toBe("asian tiger mosquito");
    expect(speciesWords("Why is the Asian tiger mosquito on Spain's list?", "spain")).toBe("asian tiger mosquito");
    expect(speciesWords("What should India watch for next season?", "india")).toBe("");
  });
  it("tells the kinds of question apart", () => {
    expect(parse("What should India watch for next?", places)).toMatchObject({ kind: "place", year: 2023, group: null });
    expect(parse("Which insects could reach Kenya?", places)).toMatchObject({ kind: "place", group: "insects" });
    expect(parse("Was the list for Japan in 2000 right?", places)).toMatchObject({ kind: "check", year: 2000 });
    expect(parse("Why is the Asian tiger mosquito on Spain's list in 2000?", places)).toMatchObject({ kind: "why", species: "asian tiger mosquito", year: 2000 });
    expect(parse("Where will the brown marmorated stink bug turn up next?", places)).toMatchObject({ kind: "species" });
    expect(parse("How could the brown marmorated stink bug reach Spain?", places)).toMatchObject({ kind: "chains", species: "brown marmorated stink bug", place: { name: "Spain" } });
    expect(parse("Which route could carry the Asian tiger mosquito into the UK in 2000?", places)).toMatchObject({ kind: "chains", year: 2000 });
    expect(parse("hello", places)).toMatchObject({ kind: "species" });
    expect(parse("?", places)).toMatchObject({ kind: "unknown" });
    // "us" is the asker, not a species ("US" in capitals is the United States)
    expect(parse("Which insects could reach us?", places)).toMatchObject({ kind: "unknown" });
  });
  it("spots the questions the graph holds no facts for, and leaves the ones it does", () => {
    const why = (q: string) => (parse(q, places) as { kind: string; why?: string }).why;
    expect(why("How harmful is the Asian tiger mosquito in Spain?")).toBe("harm");
    expect(why("How do I eradicate the Asian tiger mosquito?")).toBe("control");
    expect(why("How much will the Asian tiger mosquito cost Spain?")).toBe("cost");
    expect(why("Is the Asian tiger mosquito established in Spain?")).toBe("established");
    expect(why("When will the brown marmorated stink bug reach Spain?")).toBe("when");
    expect(why("What will arrive in India by 2030?")).toBe("future");
    expect(why("What did Spain's list say in 1950?")).toBe("past");
    for (const q of ["What should India watch for next?", "Which insects could reach Kenya?", "Was the list for Japan in 2000 right?", "When was the Asian tiger mosquito first recorded in Spain?", "Why is the Asian tiger mosquito on Spain's list in 2000?", "Add the top three for India to my shortlist.", "How could the brown marmorated stink bug reach Spain?"]) {
      expect(parse(q, places).kind, q).not.toBe("decline");
    }
  });
  it("searches names as plain words", () => {
    expect(plainWords('tiger (mosquito) "AND" -x')).toBe("tiger mosquito AND x");
  });
});

describe("tools and planner on the graph", () => {
  let ctx: ToolContext;
  const offers: Offer[] = [];
  const events: AgentEvent[] = [];
  const emit = (e: AgentEvent) => events.push(e);

  beforeAll(async () => {
    const host = nodeHost({ graphDir, wasmPath: `${root}apps/web/node_modules/@relate/relate-wasm/relate_bg.wasm` });
    await host.ready();
    ctx = { host, shortlist: memoryShortlist(), baseUrl: "https://stowaway.byharsh.cv", offer: (o) => offers.push(o) };
  }, 120_000);

  it("every tool has a unique name, a title and an object schema", () => {
    expect(new Set(TOOLS.map((t) => t.name)).size).toBe(TOOLS.length);
    for (const t of TOOLS) {
      expect(t.title).toBeTruthy();
      expect(t.input_schema.type).toBe("object");
    }
  });

  it("answers Spain's insects as of 2000 with the tiger mosquito on top, and shows the queries", async () => {
    events.length = 0;
    const text = await runPlanner("Which insects should Spain have watched for in 2000?", places, ctx, emit);
    expect(text).toContain("Aedes albopictus");
    expect(text).toMatch(/Why Asian tiger mosquito \(\*Aedes albopictus\*\) is number 1/);
    const steps = events.flatMap((e) => (e.type === "step" && e.step.status === "done" ? [e.step] : []));
    expect(steps.map((s) => s.tool)).toEqual(["watch_list", "route_evidence"]);
    expect(steps[0].queries.map((q) => q.name)).toContain("watchlist");
    expect(steps[0].queries[0].query).toContain("MATCH (b:Region {id: $place})");
  }, 60_000);

  it("checks a past list against what arrived", async () => {
    const text = await runPlanner("Was the insect list for Spain in 2000 right?", places, ctx, emit);
    expect(text).toMatch(/Aedes albopictus\*.*recorded in 2004/);
  }, 60_000);

  it("explains why a species is on a list, with the routes' counts", async () => {
    const text = await runPlanner("Why is the Asian tiger mosquito on Spain's list in 2000?", places, ctx, emit);
    expect(text).toContain("is number 1");
    expect(text).toMatch(/were first recorded in Spain between 1991 and 2000/);
  }, 60_000);

  it("says when a species is already recorded in the place", async () => {
    const text = await runPlanner("Why is the Asian tiger mosquito on Spain's list?", places, ctx, emit);
    expect(text).toContain("already recorded in **Spain**");
    expect(text).toContain("2004");
  }, 60_000);

  it("ranks today's list for a country, with GBIF's records set aside", async () => {
    const text = await runPlanner("What should India watch for next?", places, ctx, emit);
    expect(text).toContain("**India, today.**");
    expect(text).toMatch(/1\. .+\. Already in \d+ places; would ride in from/);
  }, 120_000);

  it("follows one species", async () => {
    const text = await runPlanner("Where will the Asian tiger mosquito turn up next?", places, ctx, emit);
    expect(text).toContain("Aedes albopictus");
    expect(text).toMatch(/1\. \*\*/);
  }, 60_000);

  it("traces the chains of routes from a species to a place, as a description and not a forecast", async () => {
    events.length = 0;
    const text = await runPlanner("How could the Asian tiger mosquito reach the UK in 2000?", places, ctx, emit);
    const steps = events.flatMap((e) => (e.type === "step" && e.step.status === "done" ? [e.step] : []));
    expect(steps.map((s) => s.tool)).toEqual(["find_species", "how_it_could_get_here"]);
    const out = steps[1].output as { place_id: number; chains: { ids?: number[]; place_ids: number[]; hops: { route_q: number }[]; n_hops: number; score: number }[] };
    expect(out.place_id).toBe(byName("United Kingdom").id);
    expect(out.chains.length).toBeGreaterThan(0);
    for (const c of out.chains) {
      expect(c.n_hops).toBeGreaterThanOrEqual(1);
      expect(c.n_hops).toBeLessThanOrEqual(3);
      expect(c.hops).toHaveLength(c.n_hops);
      expect(c.place_ids.at(-1)).toBe(out.place_id);
    }
    expect(steps[1].queries.map((q) => q.name)).toEqual(expect.arrayContaining(["species_path", "route_chains", "capsule_info"]));
    expect(steps[1].queries.find((q) => q.name === "route_chains")!.query).toMatch(/ROUTE\*1\.\.2/);
    expect(text).toContain("not a forecast");
    expect(text).toContain("Aedes albopictus");
    const ui = events.find((e) => e.type === "ui");
    expect(JSON.stringify(ui)).toContain("RouteChains");
  }, 60_000);

  it("refuses a bad place or year for the chains tool", async () => {
    await expect(runTool("how_it_could_get_here", { species_id: 6178, place_id: 80, as_of: 1995 }, ctx, emit)).rejects.toThrow(/as_of must be one of/);
    await expect(runTool("how_it_could_get_here", { species_id: 6178 }, ctx, emit)).rejects.toThrow(/place_id must be a whole number/);
  });

  it("runs a what-if inside one transaction and leaves nothing behind", async () => {
    const spain = byName("Spain").id;
    const r = await runTool("what_if", { species_id: 6178, found_in_place_id: byName("France").id, place_id: spain, as_of: 2000 }, ctx, emit);
    const out = r.output as { before: { rank: number }; after: { rank: number }; hypothetical_records_left_in_graph: number };
    expect(out.hypothetical_records_left_in_graph).toBe(0);
    expect(out.after.rank).toBeLessThanOrEqual(out.before.rank);
  }, 60_000);

  it("acts: adds to the shortlist, prepares a CSV and a link", async () => {
    const spain = byName("Spain").id;
    await runTool("add_to_shortlist", { species_id: 6178, place_id: spain, as_of: 2000, note: "top of the list" }, ctx, emit);
    expect(ctx.shortlist.list()).toEqual([expect.objectContaining({ name: "Aedes albopictus", place: "Spain", note: "top of the list" })]);
    await runTool("export_csv", { place_id: spain, as_of: 2000, group: "insects", limit: 5 }, ctx, emit);
    const csv = offers.find((o) => o.kind === "download");
    expect(csv && csv.kind === "download" && csv.text.split("\n").find((l) => l.startsWith("1,"))).toContain("Aedes albopictus");
    await runTool("open_view", { view: "watch", place_id: spain, as_of: 2000, group: "insects", reveal: true }, ctx, emit);
    expect(offers.find((o) => o.kind === "open")).toMatchObject({ href: `https://stowaway.byharsh.cv/watch?place=${spain}&year=2000&group=insects&reveal=1` });
    await runTool("remove_from_shortlist", { species_id: 6178, place_id: spain }, ctx, emit);
    expect(ctx.shortlist.list()).toEqual([]);
  }, 60_000);

  it("refuses writes and bad input with a reason", async () => {
    await expect(runTool("run_cypher", { query: "MATCH (n) DETACH DELETE n" }, ctx, emit)).rejects.toThrow(/only read queries/);
    await expect(runTool("watch_list", { place_id: 80, as_of: 1995 }, ctx, emit)).rejects.toThrow(/as_of must be one of/);
    await expect(runTool("what_arrived", { place_id: 80, as_of: 2023, species_ids: [1] }, ctx, emit)).rejects.toThrow(/ten years haven't happened/);
    await expect(runTool("no_such_tool", {}, ctx, emit)).rejects.toThrow(/no tool called/);
  });

  describe("what the graph cannot answer: it says so, names the missing fact and offers the nearest thing", () => {
    const refuses = (text: string) => expect(text).toMatch(/^\*\*I can't answer that from the graph\.\*\*/);

    it("harm: no impact data; offers where the species is and whether it is already in the place", async () => {
      const text = await runPlanner("How harmful is the Asian tiger mosquito in Spain?", places, ctx, emit);
      refuses(text);
      expect(text).toContain("no harm or impact data");
      expect(text).toContain("already recorded in **Spain**");
      expect(text).not.toMatch(/\b(crop loss|kills|disease|dengue)\b/i);
    }, 60_000);

    it("control: no control or legal data; offers the routes it would arrive by", async () => {
      const text = await runPlanner("How do I eradicate the Asian tiger mosquito?", places, ctx, emit);
      refuses(text);
      expect(text).toContain("no control, eradication, treatment or legal information");
      expect(text).toContain("plant-protection office");
      expect(text).toContain("Aedes albopictus");
    }, 60_000);

    it("cost: no economic data", async () => {
      const text = await runPlanner("How much will the Asian tiger mosquito cost Spain?", places, ctx, emit);
      refuses(text);
      expect(text).toContain("no cost, price or economic data");
      expect(text).not.toMatch(/[$€£]\s?\d/);
    }, 60_000);

    it("established: the graph has first records, not establishment, and gives the first record", async () => {
      const text = await runPlanner("Is the Asian tiger mosquito established in Spain?", places, ctx, emit);
      refuses(text);
      expect(text).toContain("first records, not establishment");
      expect(text).toContain("first record there is from 2004");
    }, 60_000);

    it("a date after the data: the records end in 2023, and today's list is the nearest answer", async () => {
      const text = await runPlanner("Which insects could reach India by 2030?", places, ctx, emit);
      refuses(text);
      expect(text).toContain("records end in 2023");
      expect(text).toContain("nothing about 2030");
      expect(text).toContain("**India, today.**");
      expect(text).not.toContain("2030, with records");
    }, 120_000);

    it("when a species will arrive: no timing; offers its rank", async () => {
      const text = await runPlanner("When will the Asian tiger mosquito reach Japan?", places, ctx, emit);
      refuses(text);
      expect(text).toContain("holds no timing");
    }, 60_000);

    it("a name that is neither a place nor a species: says it is not in the data, ranks nothing", async () => {
      events.length = 0;
      const text = await runPlanner("What should Atlantisland watch for next?", places, ctx, emit);
      expect(text).toContain("isn't in the data");
      expect(text).toContain("267 places");
      expect(events.some((e) => e.type === "step" && e.step.tool === "watch_list")).toBe(false);
    }, 60_000);
  });

  describe("bad input is refused, not answered with an empty success", () => {
    const refused = (tool: string, input: Record<string, unknown>, message: RegExp) =>
      expect(TOOL[tool].run(input, ctx)).rejects.toSatisfy((e: unknown) => e instanceof ToolError && message.test(e.message));
    const spain = () => byName("Spain").id;

    it("an unknown place_id names the id and points to find_place", async () => {
      await refused("watch_list", { place_id: 99999 }, /no place with id 99999.*find_place/);
      await refused("route_evidence", { place_id: -1 }, /no place with id -1/);
      await refused("what_arrived", { place_id: 99999, as_of: 2000, species_ids: [1] }, /no place with id 99999/);
      await refused("export_csv", { place_id: 99999 }, /no place with id 99999/);
      await refused("open_view", { view: "watch", place_id: 99999 }, /no place with id 99999/);
      await refused("how_it_could_get_here", { species_id: 1, place_id: 99999 }, /no place with id 99999/);
    }, 60_000);
    it("an unknown species_id names the id and points to find_species", async () => {
      await refused("where_next", { species_id: -1 }, /no species with id -1.*find_species/);
      await refused("how_it_could_get_here", { species_id: -1, place_id: spain() }, /no species with id -1/);
      await refused("what_if", { species_id: -1, found_in_place_id: spain(), place_id: spain() }, /no species with id -1/);
      await refused("what_if", { species_id: 1, found_in_place_id: 99999, place_id: spain() }, /no place with id 99999/);
      await refused("open_view", { view: "species", species_id: -1 }, /no species with id -1/);
      await refused("remove_from_shortlist", { species_id: -1, place_id: spain() }, /no species with id -1/);
    }, 60_000);
    it("refuses the wrong types the schemas forbid", async () => {
      await refused("find_place", { name: 123 }, /name must be text/);
      await refused("find_species", { name: ["x"] }, /name must be text/);
      await refused("run_cypher", { query: "RETURN 1", params: "bad" }, /params must be an object/);
      await refused("run_cypher", { query: 5 }, /query must be text/);
      await refused("route_evidence", { place_id: spain(), from_place_ids: "x" }, /from_place_ids must be a list of whole numbers/);
      await refused("route_evidence", { place_id: spain(), from_place_ids: [1, "a"] }, /from_place_ids must be a list/);
      await refused("what_arrived", { place_id: spain(), as_of: 2000, species_ids: "x" }, /species_ids must be a list/);
      await refused("watch_list", { place_id: "22" }, /place_id must be a whole number/);
    }, 60_000);
    it("still answers a real place and species", async () => {
      const r = await TOOL.where_next.run({ species_id: 1 }, ctx).catch((e: unknown) => e);
      expect(r instanceof ToolError && /no species/.test(r.message)).toBe(false);
    }, 60_000);
  });
});
