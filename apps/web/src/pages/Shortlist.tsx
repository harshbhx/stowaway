// The shortlist: the species a visitor decided to watch for, by place. It lives in this browser; it can be
// downloaded as CSV, and each entry links back to its list and to the agent.
import { useMemo, useSyncExternalStore } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import { localShortlist } from "../agent/shortlist";
import { download, shortlistCsv } from "../lib/csv";
import { Download, Printer } from "../ui/icons";
import { Pip } from "../ui/pip/Pip";

export function Shortlist() {
  const items = useSyncExternalStore(localShortlist.subscribe, localShortlist.list, localShortlist.list);
  const byPlace = useMemo(() => {
    const m = new Map<string, typeof items>();
    for (const it of items) m.set(it.place, [...(m.get(it.place) ?? []), it]);
    return [...m];
  }, [items]);
  return (
    <div className="app-page">
      <div className="app-head">
        <div className="app-head-text">
          <h1 className="app-title">Your shortlist</h1>
          <p className="quiet screen-only">The species you chose to watch for, by place. Kept in this browser only; print it as a one-page briefing or download it to share it.</p>
          <p className="print-only small">From STOWAWAY (stowaway.byharsh.cv), printed {new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}. Each species is ranked by the routes into its place learned from first records up to 2023; most ranked species are never recorded within ten years. To report a sighting, contact your country's plant-protection office or environment agency.</p>
        </div>
        <div className="app-actions">
          <Button size="sm" label="Print a briefing" icon={<Icon icon={Printer} size="sm" />} isDisabled={!items.length} onClick={() => window.print()} />
          <Button size="sm" label="Download CSV" icon={<Icon icon={Download} size="sm" />} isDisabled={!items.length} onClick={() => download("stowaway-shortlist.csv", shortlistCsv(items))} />
        </div>
      </div>
      {items.length === 0 ? (
        <div className="card empty-state">
          <Pip mood="curious" size={80} />
          <h2>Nothing saved yet</h2>
          <p className="quiet">Press the bookmark beside a species on your overview or any watch list, or ask the agent: "add the top three for India to my shortlist".</p>
          <div className="row-actions" style={{ justifyContent: "center" }}>
            <Button variant="primary" size="sm" label="Open your overview" href="/dashboard" />
            <Button size="sm" label="Ask the agent" href="/ask" />
          </div>
        </div>
      ) : (
        byPlace.map(([place, list]) => (
          <section key={place} className="card" aria-labelledby={`sl-${list[0].place_id}`}>
            <div className="card-head">
              <h2 id={`sl-${list[0].place_id}`}>{place}</h2>
              <RouterLink className="card-link" to={`/watch?place=${list[0].place_id}&year=2023&group=all`}>Open {place}'s list</RouterLink>
            </div>
            <ul className="short-list">
              {list.map((it) => (
                <li key={`${it.species_id}-${it.place_id}`}>
                  <span className="sl-name">{it.common ? <>{it.common} <span className="sci quiet">{it.name}</span></> : <span className="sci">{it.name}</span>}{it.note && <span className="small quiet">: {it.note}</span>}</span>
                  <span className="small quiet">{it.as_of === 2023 ? "today's list" : `list as of ${it.as_of}`}</span>
                  <span className="row-actions">
                    <Button size="sm" variant="ghost" label={`Ask why ${it.common ?? it.name} is on the list`} href={`/ask?q=${encodeURIComponent(`Why is ${it.common ? `the ${it.common}` : it.name} on ${place}'s list?`)}`}>Why?</Button>
                    <Button size="sm" variant="ghost" label={`Remove ${it.name} for ${place}`} onClick={() => localShortlist.remove(it.species_id, it.place_id)}>Remove</Button>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
