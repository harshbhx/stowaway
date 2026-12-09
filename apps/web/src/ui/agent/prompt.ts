// What the question box says around the question, on the start page and on Ask (ui/agent/PromptBox.tsx): the questions
// it suggests for the visitor's place, who answers, the address a question is sent to, and the "/" key. Plain functions,
// so they are tested without a page (prompt.test.ts).
import { MODELS, siteClaude } from "../../agent/claude";
import { the } from "../../lib/names";

/** Whether Claude runs on the site's key, and on which models; null while the site hasn't said. */
export type SiteStatus = { available: boolean; models: string[] } | null;

/** Three questions for a place, each answered with a different drawing: a ranked list with the routes behind it, a
 *  past list checked against what really arrived, and a map of where one species could turn up next. Each is also a
 *  question the built-in planner can answer, so they work with or without Claude. Short, so they sit in two rows. */
export function starters(place: string | null): string[] {
  const p = place ? the(place) : "my country";
  return [`What should ${p} watch for next?`, `Was ${p}'s 2000 list right?`, "Where will the Asian tiger mosquito go next?"];
}

/** The Ask page with a question, and the place it is about (the start page's way in). */
export function askHref(question: string, place: number | null): string {
  const p = new URLSearchParams({ q: question.trim() });
  if (place != null) p.set("place", String(place));
  return `/ask?${p}`;
}

const modelName = (id: string | undefined) => MODELS.find((m) => m.id === id)?.label ?? "Claude";

/** Who will answer a question sent from the start page, in one short line (it sits in the box's footer, beside send);
 *  while the site hasn't said, the line says only where answers come from. */
export function answerer(site: SiteStatus): { tone: "claude" | "planner" | "checking"; text: string } {
  if (site === null) return { tone: "checking", text: "Answers come from graph lookups you can see." };
  if (site.available && site.models.length) return { tone: "claude", text: `${modelName(site.models[0])} answers, from graph lookups you can see.` };
  return { tone: "planner", text: "The built-in planner answers, from graph lookups you can see." };
}

/** Who answers on Ask, for the line under the box: the model and whose key, or the planner. */
export function answererOnAsk(label: string | null, siteOn: boolean): { tone: "claude" | "planner"; text: string } {
  if (!label) return { tone: "planner", text: "The built-in planner answers (no model)" };
  return { tone: "claude", text: `${label} answers ${siteOn ? "on the site's key" : "with your key"}` };
}

let asked: Promise<{ available: boolean; models: string[] }> | null = null;
/** The site's answer to "is Claude on?", asked once per page load however many boxes want it. */
export const siteStatus = () => (asked ??= siteClaude());

/** A key pressed in a field types; "/" only jumps to the question box from elsewhere on the page. */
export const isEditable = (t: EventTarget | null) =>
  typeof HTMLElement !== "undefined" && t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.getAttribute("role") === "textbox");

/** The keyboard shortcut to the question box: "/" with no modifier, from outside a field. */
export const isSlash = (e: Pick<KeyboardEvent, "key" | "metaKey" | "ctrlKey" | "altKey" | "target">) => e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey && !isEditable(e.target);
