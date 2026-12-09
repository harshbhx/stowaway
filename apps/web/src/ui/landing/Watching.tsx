// What other visitors are watching this week: the places whose lists were opened most, from the site's anonymous
// pulse (lib/pulse.ts), named from the places the page already has. The section isn't drawn at all without a count:
// no pulse, no places, or nothing opened yet this week.
import { Card } from "@astryxdesign/core/Card";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import type { PlaceRow } from "../../lib/data";
import { TODAY } from "../../lib/lists";
import type { Pulse } from "../../lib/pulse";
import { Bar } from "../app/Progress";
import { SiteHead } from "../kit";

export function Watching({ pulse, places }: { pulse: Pulse | null; places: PlaceRow[] | null }) {
  const byId = new Map((places ?? []).map((p) => [p.id, p]));
  const rows = (pulse?.places ?? []).filter((p) => p.n > 0 && byId.has(p.id)).map((p) => ({ ...p, place: byId.get(p.id)! }));
  if (!pulse || !rows.length) return null;
  const max = rows[0].n;
  return (
    <section className="lwatch" id="watching" aria-labelledby="watching-h">
      <SiteHead split id="watching-h" title="What other visitors are watching">
        The places whose lists were opened most this week. Counted anonymously: once per place per browser per day, with no cookie and no id.
      </SiteHead>
      <Card padding={0}>
        <List hasDividers density="spacious" edge="bleed">
          {rows.map((r, i) => (
            <ListItem
              key={r.id}
              itemKey={r.id}
              href={`/watch?place=${r.id}&year=${TODAY}&group=all`}
              startContent={<span className={i === 0 ? "rank top" : "rank"}>{i + 1}</span>}
              label={r.place.name}
              description={r.place.subregion}
              endContent={
                <span className="watch-count">
                  <span className="compare"><Bar meter value={Math.max(3, Math.round((r.n / max) * 100))} label={`${r.n} lists opened`} /></span>
                  <Text type="supporting">{r.n.toLocaleString("en")} {r.n === 1 ? "list" : "lists"}</Text>
                </span>
              }
            />
          ))}
        </List>
      </Card>
      {pulse.answers > 0 && (
        <Text type="supporting">
          This week Claude also answered {pulse.answers.toLocaleString("en")} {pulse.answers === 1 ? "question" : "questions"} on this site{pulse.cached > 0 ? `, ${pulse.cached.toLocaleString("en")} of them at once from earlier answers` : ""}.
        </Text>
      )}
    </section>
  );
}
