// The start page's example answer (AskExample.tsx): what the agent drew for one real question, kept as data. The steps
// in exampleAnswer.json are the rows the built-in planner's lookups returned on the site's own graph, saved once and
// checked against the graph by exampleAnswer.test.ts, so the example never shows a number the graph didn't give. It is
// drawn through the same A2UI check as a live answer (agent/a2ui.ts): a component can only show those rows.
import { CATALOG_ID, dataModelOf, validate, type Validation } from "../../agent/a2ui";
import type { Step } from "../../agent/steps";
import type { TraceQuery } from "../../agent/tools";
import saved from "./exampleAnswer.json";

/** A lookup as the file keeps it: a step without its timing, which changes from run to run. */
export interface SavedStep { id: string; tool: string; title: string; kind: "read" | "action"; input: Record<string, unknown>; output: unknown; queries: Omit<TraceQuery, "ms">[] }
export interface SavedExample { question: string; place: { id: number; name: string }; steps: SavedStep[] }

export const EXAMPLE = saved as SavedExample;

/** The saved lookups as finished steps, the shape every answer's components are drawn from. */
export const exampleSteps = (ex: SavedExample = EXAMPLE): Step[] =>
  ex.steps.map((s) => ({ ...s, status: "done", queries: s.queries.map((q) => ({ ...q, ms: 0 })) }));

/** The message the example is drawn with: the top of the watch list, bound to the saved watch_list call. */
export function exampleMessage(ex: SavedExample = EXAMPLE) {
  const call = ex.steps.find((s) => s.tool === "watch_list")?.id ?? "missing";
  return {
    version: "1.0",
    createSurface: {
      surfaceId: "example",
      catalogId: CATALOG_ID,
      components: [
        { id: "root", component: "Column", children: ["list"] },
        { id: "list", component: "WatchList", rows: { "@path": `/calls/${call}/output/species` }, limit: 3 },
      ],
    },
  };
}

/** The example, checked like any answer: refused or empty means the page shows nothing rather than a broken card. */
export const exampleSurface = (ex: SavedExample = EXAMPLE): Validation => validate(exampleMessage(ex), dataModelOf(exampleSteps(ex)));

/** What each saved lookup returned, counted, for the line under the example: "watch_list, 10 species". */
export function lookupSummary(ex: SavedExample = EXAMPLE): { tool: string; count: number; noun: string }[] {
  return ex.steps.map((s) => {
    const o = s.output as { species?: unknown[]; routes?: unknown[] };
    return Array.isArray(o.species) ? { tool: s.tool, count: o.species.length, noun: "species" } : { tool: s.tool, count: Array.isArray(o.routes) ? o.routes.length : 0, noun: "routes" };
  });
}
