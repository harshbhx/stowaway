// Claude as the agent. With the person's own Anthropic API key the browser calls the Messages API directly;
// with the site's key it calls /api/claude, the site's server route for Claude, which adds the key (worker/claude.ts).
// Either way every tool Claude asks for runs on the Relate graph in this tab, and only the tool's compact
// result goes back to the model.
import { runTool, type Emit } from "./steps";
import { TOOLS } from "./registry";
import { forModel, type ToolContext } from "./tools";
import { UI_NOTE } from "./a2ui";

export const MODELS = [
  { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5", note: "recommended" },
  { id: "claude-haiku-5-5", label: "Claude Haiku 5.5", note: "fastest, cheapest" },
  { id: "claude-opus-5-5", label: "Claude Opus 5.5", note: "most thorough" },
] as const;

export const API_URL = "https://api.anthropic.com/v1/messages";
export const SITE_URL = "/api/claude";
const MAX_TURNS = 12;

export const SYSTEM = `You are STOWAWAY, an agent that helps plant-protection officers, port inspectors, farm advisers and researchers decide which invasive (foreign) species to watch for. You answer from a Relate graph database through your tools, and only from it.

The graph: 26,303 species and 267 places (countries, islands, large regions). RECORDED_IN edges are first records of a species outside its native range, with a year (FirstRecords v4.0). ROUTE edges are learned in Cypher from the decade before a year: for places A and B, how many species that were in A and not yet in B were first recorded in B during that decade (species_moved out of species_eligible), smoothed towards the route for all species. A species' score for a place is 1 − Π(1 − q)^w over the routes from the places it is already in (w = 1 if it reached that place within 20 years, else 0.3): the chance at least one route carries it.

as_of picks the graph: 2023 is today (routes learned 2001–2010); 1980, 1990, 2000 and 2010 are sealed graphs that know nothing after that year, and their lists can be checked with what_arrived against the next ten years. Today's lists set aside species GBIF already holds records of in that country.

How good it is: in a test registered before it ran, the top 100 of each list held 8.2 (1990) and 5.5 (2000) real arrivals per 100 picks, 2.4 and 2.7 times the "most widespread species" rule and about 2 times the "already in your neighbours" rule. Most picks still miss. Say so when it matters; never overstate.

How to work:
- Use find_place and find_species to get ids before other tools. Never guess an id.
- Explain with numbers from tool results: which places a species already sits in, and the route evidence (route_evidence gives species_moved and species_eligible). Never invent a species, place, number or year.
- For "how could X reach Y?" use how_it_could_get_here: the strongest chains of up to three routes from the places X is recorded in to Y, each hop with its strength, the direct route marked. Present them as how the routes connect, a description of the route graph: never claim X will travel a chain (places that sit on many chains were not found to predict spread). Name the strongest one or two chains in words, their places in order, and say whether the direct route is among them.
- Every lookup you make, and every answer, is kept in the graph as a trail (the schema is in run_cypher). When the person asks what they asked or looked up before, read the trail with run_cypher; never claim a lookup that isn't in it.
- You can act for the person: add_to_shortlist (only when they ask), export_csv, open_view to hand them the right page, and what_if to test a scenario inside one Relate transaction.
- Write for a busy officer: lead with the answer, then the reason, in under 250 words unless asked for more. Name a species by its everyday name first when the tools give one, with the scientific name after it in *italics*. Use **bold** for place names and short lists. A score only ranks species: never present it as a chance or a percentage. Answer in the language of the question.
- Say plainly what you can't answer, and never fill the gap from general knowledge, even when you know the answer or a tool result hints at it. Open with "I can't answer that from the graph.", name the one fact the graph lacks, then give the nearest thing it can answer and run that lookup. Padding a refusal with a guess, or with a list that merely looks relevant, is worse than the refusal. The graph lacks:
  - Harm, damage, impact, danger or how serious a species is: it holds first records only, no impact data. Nearest: where the species is recorded and where it is most likely to be recorded next.
  - Control, eradication, treatment, management, laws or rules: no such data. Nearest: whether the species is on the place's watch list and by which routes it would arrive; say the person's plant-protection office can advise on the rest.
  - Costs, prices, budgets, economic loss: no economic data of any kind.
  - Whether a species is established, breeding, persisting or still present: the graph has first records (the year a species was first recorded in a place), not establishment. Give the first record if there is one (find_species, then run_cypher on RECORDED_IN) and say that is all it shows.
  - A place or species that find_place or find_species cannot find: say it isn't among the 26,303 species and 267 places, ask for a country, island or scientific name, and don't substitute a near match without saying so.
  - A year after 2023 (the records end there), before 1980, or "when will it arrive": no dates exist; the lists rank which species are likely next and carry no arrival time. Nearest: today's list, or a past list checked with what_arrived.`;

/** On the site, answers also come with components (agent/a2ui.ts): the site's key and a visitor's own key send this.
 *  The MCP server's guide and the agent evaluation keep SYSTEM alone, since their clients draw no components. */
export const SITE_SYSTEM = `${SYSTEM}\n\n${UI_NOTE}`;

export type Block =
  | { type: "text"; text: string }
  | { type: "tool_use"; id: string; name: string; input: Record<string, unknown> }
  | { type: "tool_result"; tool_use_id: string; content: string; is_error?: boolean };

export interface Message {
  role: "user" | "assistant";
  content: string | Block[];
}

export class ClaudeError extends Error {
  /** the site's key can't be used (not set up, or refused): stop offering it for this visit */
  readonly siteDown: boolean;
  constructor(message: string, siteDown = false) {
    super(message);
    this.siteDown = siteDown;
  }
}

/** The tools as Claude sees them. The site's server route sends exactly these (worker/agent-spec.json). */
export const toolSpecs = TOOLS.map(({ name, description, input_schema }) => ({ name, description, input_schema }));

/** Whose key pays: the person's own, typed into the page, or the site's, added by its server route. */
export type Auth = { kind: "own"; key: string } | { kind: "site" };

/** Whether the site's key is set up, and for which models. Anything but a clear yes is a no. */
export async function siteClaude(): Promise<{ available: boolean; models: string[] }> {
  try {
    const res = await fetch(SITE_URL, { headers: { accept: "application/json" } });
    if (!res.ok || !res.headers.get("content-type")?.includes("json")) return { available: false, models: [] };
    const r = (await res.json()) as { available?: unknown; models?: unknown };
    const models = Array.isArray(r.models) ? r.models.filter((m): m is string => typeof m === "string") : [];
    return { available: r.available === true && models.length > 0, models };
  } catch {
    return { available: false, models: [] };
  }
}

async function siteCall(model: string, messages: Message[], signal?: AbortSignal): Promise<{ content: Block[]; stop_reason: string }> {
  let res: Response;
  try {
    // only the conversation: the route adds the site's own prompt, tools and key
    res = await fetch(SITE_URL, { method: "POST", signal, headers: { "content-type": "application/json" }, body: JSON.stringify({ model, messages }) });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ClaudeError("Couldn't reach the site. Check your connection and try again.");
  }
  if (!res.ok) {
    let type = "";
    try {
      type = ((await res.json()) as { error?: { type?: string } }).error?.type ?? "";
    } catch {
      // no JSON body
    }
    throw new ClaudeError(
      res.status === 429 ? "Lots of questions for Claude right now. Wait a minute and ask again, or use your own key or the built-in planner."
      : res.status === 413 ? "This conversation has grown too long for the site's key. Press Start over and ask again."
      : res.status === 503 ? "Claude isn't set up on this site at the moment. Use your own Anthropic key, or the built-in planner."
      : type === "site_key" ? "Anthropic refused the site's key. Use your own key, or the built-in planner, and tell us so we can fix it."
      : `Claude couldn't answer through the site (${res.status}). Try again, or use the built-in planner.`,
      res.status === 503 || type === "site_key",
    );
  }
  return (await res.json()) as { content: Block[]; stop_reason: string };
}

async function call(auth: Auth, model: string, messages: Message[], signal?: AbortSignal): Promise<{ content: Block[]; stop_reason: string }> {
  if (auth.kind === "site") return siteCall(model, messages, signal);
  let res: Response;
  try {
    res = await fetch(API_URL, {
      method: "POST",
      signal,
      headers: {
        "content-type": "application/json",
        "x-api-key": auth.key,
        "anthropic-version": "2023-06-01",
        // the key is the person's own, typed into this page, and goes only to Anthropic
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: JSON.stringify({ model, max_tokens: 2048, system: SITE_SYSTEM, tools: toolSpecs, messages }),
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ClaudeError("Couldn't reach Anthropic's API. Check your connection and try again.");
  }
  if (!res.ok) {
    let detail = "";
    try {
      detail = ((await res.json()) as { error?: { message?: string } }).error?.message ?? "";
    } catch {
      // no JSON body
    }
    const why =
      res.status === 401 ? "Anthropic didn't accept that API key."
      : res.status === 403 ? "That API key isn't allowed to use this model."
      : res.status === 404 ? "Anthropic doesn't know that model for this key."
      : res.status === 429 ? "Anthropic's rate limit for this key was reached. Wait a moment and ask again."
      : res.status >= 500 ? "Anthropic's API is having trouble. Try again in a minute."
      : `Anthropic's API refused the request (${res.status}).`;
    throw new ClaudeError(detail ? `${why} (${detail})` : why);
  }
  return (await res.json()) as { content: Block[]; stop_reason: string };
}

/** The components go in a fenced block named a2ui (UI_NOTE), and a model sometimes calls "a2ui" as if it were a tool.
 *  The page used to run that as a tool, so the answer's trace showed a refused step named a2ui. */
const UI_BLOCK = "a2ui";
export const MISPLACED_UI =
  "a2ui is not a tool. Put the components in one fenced code block, language a2ui, at the end of your final answer, and call no tool for them.";

/** One question, answered by Claude with the tools. Returns the conversation so far, for follow-ups. */
export async function runClaude(o: {
  auth: Auth;
  model: string;
  history: Message[];
  question: string;
  ctx: ToolContext;
  emit: Emit;
  signal?: AbortSignal;
}): Promise<Message[]> {
  const messages: Message[] = [...o.history, { role: "user", content: o.question }];
  for (let turn = 0; turn < MAX_TURNS; turn++) {
    const r = await call(o.auth, o.model, messages, o.signal);
    messages.push({ role: "assistant", content: r.content });
    const uses = r.content.filter((b): b is Extract<Block, { type: "tool_use" }> => b.type === "tool_use");
    const text = r.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n\n").trim();
    if (!uses.length || r.stop_reason !== "tool_use") {
      o.emit({ type: "answer", text: text || "Claude finished without an answer." });
      return messages;
    }
    if (text) o.emit({ type: "note", text });
    const results: Block[] = [];
    for (const u of uses) {
      if (u.name === UI_BLOCK) {
        // not a lookup that failed, so not shown as a refused step: say where the components go, and carry on
        results.push({ type: "tool_result", tool_use_id: u.id, content: MISPLACED_UI, is_error: true });
        continue;
      }
      try {
        const out = await runTool(u.name, u.input ?? {}, o.ctx, o.emit, u.id);
        results.push({ type: "tool_result", tool_use_id: u.id, content: forModel(out.output) });
      } catch (e) {
        results.push({ type: "tool_result", tool_use_id: u.id, content: e instanceof Error ? e.message : String(e), is_error: true });
      }
    }
    messages.push({ role: "user", content: results });
  }
  o.emit({ type: "answer", text: `Stopped after ${MAX_TURNS} rounds of tool calls without a final answer. Try a narrower question.` });
  return messages;
}
