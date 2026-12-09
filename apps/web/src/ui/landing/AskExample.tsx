// Under the start page's question box: what an answer looks like, shown with a real one. The agent answers with
// components, not only words (agent/a2ui.ts); this draws the watch-list component it sent for one question, from the
// rows its lookups returned on this site's graph, saved in exampleAnswer.json (exampleAnswer.ts) so the start page needs no
// graph to show it. It says so, and links to the same question asked live. Open on a wide screen, folded on a phone.
import { useMemo } from "react";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { plural } from "../../lib/names";
import { askHref } from "../agent/prompt";
import { Drawn, type Ctx } from "../agent/Visuals";
import { A } from "../kit";
import { EXAMPLE, exampleSurface, lookupSummary } from "./exampleAnswer";

export function AskExample() {
  const narrow = useMediaQuery("(max-width: 720px)");
  const surface = useMemo(() => exampleSurface(), []);
  const ctx = useMemo<Ctx>(
    () => ({ step: (c) => c, tool: (c) => EXAMPLE.steps.find((s) => s.id === c)?.tool ?? "a tool", place: (id) => (id === EXAMPLE.place.id ? EXAMPLE.place.name : `Place ${id}`) }),
    [],
  );
  if (!surface.ok || !surface.components.length) return null;
  const lookups = lookupSummary();
  const list = surface.components[0].kind === "WatchList" ? surface.components[0].list : null;
  const listHref = list ? `/watch?place=${list.place_id}&year=${list.as_of}&group=${list.group}` : "/watch";
  return (
    <section className="pex" aria-label="An example answer">
      <Collapsible
        key={narrow ? "narrow" : "wide"}
        defaultIsOpen={!narrow}
        trigger={
          <span className="pex-trigger">
            <span className="pex-k">Example answer, from a real lookup</span>
            <span className="pex-q">“{EXAMPLE.question}”</span>
          </span>
        }
      >
        <div className="pex-body">
          {surface.components.map((c) => <Drawn key={c.id} r={c} ctx={ctx} />)}
          <p className="pex-src">
            Saved rows of {lookups.map((l, i) => (
              <span key={l.tool}>{i > 0 && " and "}<code>{l.tool}</code> ({plural(l.count, l.noun === "species" ? "species" : "route", l.noun)})</span>
            ))}. <A href={listHref}>Open the full list</A> or <A href={askHref(EXAMPLE.question, EXAMPLE.place.id)}>ask it live</A>.
          </p>
        </div>
      </Collapsible>
    </section>
  );
}
