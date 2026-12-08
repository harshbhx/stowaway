// Claude as the agent, with the person's own Anthropic API key. The browser calls the Messages API
// directly (no STOWAWAY server exists); every tool Claude asks for runs on the Relate graph in this tab,
// and only the tool's compact result goes back to the model.
import { runTool, type Emit } from "./steps";
import { TOOLS } from "./registry";
import { forModel, type ToolContext } from "./tools";

export const MODELS = [
  { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5", note: "recommended" },
  { id: "claude-haiku-5-5", label: "Claude Haiku 5.5", note: "fastest, cheapest" },
  { id: "claude-opus-5-5", label: "Claude Opus 5.5", note: "most thorough" },
] as const;

export const API_URL = "https://api.anthropic.com/v1/messages";
const MAX_TURNS = 12;

export const SYSTEM = `You are STOWAWAY, an agent that helps plant-protection officers, port inspectors, farm advisers and researchers decide which invasive (foreign) species to watch for. You answer from a Relate graph database through your tools, and only from it.

The graph: 26,303 species and 267 places (countries, islands, large regions). RECORDED_IN edges are first records of a species outside its native range, with a year (FirstRecords v4.0). ROUTE edges are learned in Cypher from the decade before a year: for places A and B, how many species that were in A and not yet in B were first recorded in B during that decade (species_moved out of species_eligible), smoothed towards the route for all species. A species' score for a place is 1 − Π(1 − q)^w over the routes from the places it is already in (w = 1 if it reached that place within 20 years, else 0.3): the chance at least one route carries it.

as_of picks the graph: 2023 is today (routes learned 2001–2010); 1980, 1990, 2000 and 2010 are sealed graphs that know nothing after that year, and their lists can be checked with what_arrived against the next ten years. Today's lists set aside species GBIF already holds records of in that country.

How good it is: in a test registered before it ran, the top 100 of each list held 8.2 (1990) and 5.5 (2000) real arrivals per 100 picks, 2.4 and 2.7 times the "most widespread species" rule and about 2 times the "already in your neighbours" rule. Most picks still miss. Say so when it matters; never overstate.

How to work:
- Use find_place and find_species to get ids before other tools. Never guess an id.
- Explain with numbers from tool results: which places a species already sits in, and the route evidence (route_evidence gives species_moved and species_eligible). Never invent a species, place, number or year.
- Every lookup you make, and every answer, is kept in the graph as a trail (the schema is in run_cypher). When the person asks what they asked or looked up before, read the trail with run_cypher; never claim a lookup that isn't in it.
- You can act for the person: add_to_shortlist (only when they ask), export_csv, open_view to hand them the right page, and what_if to test a scenario inside one Relate transaction.
- Write for a busy officer: lead with the answer, then the reason, in under 250 words unless asked for more. Name a species by its everyday name first when the tools give one, with the scientific name after it in *italics*. Use **bold** for place names and short lists. A score only ranks species: never present it as a chance or a percentage. Answer in the language of the question.
- If a question is outside what the graph can answer (control methods, legal advice, species not in the data), say so plainly and say what you can answer instead.`;

export type Block =
  | { type: "text"; text: string }
  | { type: "tool_use"; id: string; name: string; input: Record<string, unknown> }
  | { type: "tool_result"; tool_use_id: string; content: string; is_error?: boolean };

export interface Message {
  role: "user" | "assistant";
  content: string | Block[];
}

export class ClaudeError extends Error {}

const tools = TOOLS.map(({ name, description, input_schema }) => ({ name, description, input_schema }));

async function call(key: string, model: string, messages: Message[], signal?: AbortSignal): Promise<{ content: Block[]; stop_reason: string }> {
  let res: Response;
  try {
    res = await fetch(API_URL, {
      method: "POST",
      signal,
      headers: {
        "content-type": "application/json",
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
        // the key is the person's own, typed into this page, and goes only to Anthropic
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: JSON.stringify({ model, max_tokens: 2048, system: SYSTEM, tools, messages }),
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

/** One question, answered by Claude with the tools. Returns the conversation so far, for follow-ups. */
export async function runClaude(o: {
  key: string;
  model: string;
  history: Message[];
  question: string;
  ctx: ToolContext;
  emit: Emit;
  signal?: AbortSignal;
}): Promise<Message[]> {
  const messages: Message[] = [...o.history, { role: "user", content: o.question }];
  for (let turn = 0; turn < MAX_TURNS; turn++) {
    const r = await call(o.key, o.model, messages, o.signal);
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
      try {
        const out = await runTool(u.name, u.input ?? {}, o.ctx, o.emit);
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
