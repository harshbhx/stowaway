// A ranked list of species, one Astryx ListItem per species: its rank, its everyday name (the scientific
// name under it), its group, where it would come from, and a bar against number 1, or, once a past list
// is revealed, whether it was recorded in the ten years after. Picking a row selects it for the panel.
import type { CSSProperties, ReactNode } from "react";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Text } from "@astryxdesign/core/Text";
import { Token } from "@astryxdesign/core/Token";
import { Bar } from "./Progress";
import { VStack } from "@astryxdesign/core/VStack";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import type { SeenRow, WatchRow } from "../../engine/types";
import { fewNote, GBIF_CHECKED_LABEL, griisChecklist, dayLabel } from "../../lib/lists";
import { the } from "../../lib/names";
import { GROUP_PAINT } from "../paints";

export const GROUP_NAME: Record<string, string> = { insects: "Insect", plants: "Plant", other: "Other" };
const TOKEN: Record<string, "orange" | "teal" | "purple"> = { orange: "orange", teal: "teal", purple: "purple" };

/** "Barbados (1993), Cuba (1995) and Fiji (1988), and 2 more" */
export function fromLine(row: Pick<WatchRow, "via">, shown = 3): string {
  const top = [...row.via].sort((a, b) => b.q - a.q).slice(0, shown).map((v) => `${the(v.place)} (${v.since})`);
  const list = top.length < 2 ? top.join("") : `${top.slice(0, -1).join(", ")} and ${top[top.length - 1]}`;
  const more = row.via.length - top.length;
  return more > 0 ? `${list}, and ${more} more` : list;
}

/** The species' group as a coloured token: the colour is a category, the word carries the meaning. */
export function GroupToken({ group, fine }: { group: string; fine?: string | null }) {
  const paint = GROUP_PAINT[group];
  return <Token size="sm" label={fine || GROUP_NAME[group] || group} color={paint ? TOKEN[paint] : "gray"} />;
}

/** What happened in the ten years after a past list: "Arrived 2004", or "Not recorded by 2010". */
export function Outcome({ year, by }: { year: number | null; by: number }) {
  const text = year == null ? `Not recorded by ${by}` : `Arrived ${year}`;
  return (
    <HStack gap={1.5} vAlign="center" className={year == null ? "outcome notyet" : "outcome arrived"}>
      <StatusDot variant={year == null ? "neutral" : "success"} label={year == null ? "Not recorded" : "Arrived"} />
      <Text type="supporting" color={year == null ? "secondary" : "primary"} weight={year == null ? undefined : "medium"}>{text}</Text>
    </HStack>
  );
}

/** A bar for how a species' score compares with number 1's. Only the order is meant to be read. */
export function Compare({ score, max, rank }: { score: number; max: number; rank: number | null }) {
  const pct = Math.max(3, Math.round((score / max) * 100));
  return (
    <div className="compare" style={{ "--i": Math.min((rank ?? 1) - 1, 12) } as CSSProperties}>
      <Bar meter value={pct} label={rank === 1 ? "Number 1" : `${pct}% of number 1`} />
    </div>
  );
}

export function SpeciesName({ name, common }: { name: string; common: string | null }) {
  return <span className="sp-name">{common ? common : <i>{name}</i>}</span>;
}

/** Under this width a row has no room beside the name for an action: it moves under the row's text. */
const NARROW_ROW = "(max-width: 640px)";

export function SpeciesList({
  rows,
  max,
  selected,
  onSelect,
  ranked = true,
  outcome,
  seen,
  country,
  place,
  header,
  trailing,
  noRoutes,
  tags,
  few,
}: {
  rows: WatchRow[];
  max: number;
  selected?: number | null;
  /** picking a row selects it for a panel; without it the rows are plain */
  onSelect?: (id: number) => void;
  /** something to act on at the end of each row, such as "Ask why" */
  trailing?: (row: WatchRow, index: number) => ReactNode;
  /** said in place of the routes while they are not known yet */
  noRoutes?: string;
  /** a small tag or two of the page's own beside the group, such as "Only the routes" */
  tags?: (row: WatchRow) => ReactNode;
  /** Today's lists: GBIF records in the country below the threshold that sets a species aside (1 to 9), by species */
  few?: Map<number, number>;
  /** false for set-aside species, which have no rank */
  ranked?: boolean;
  /** after Reveal: the year each species arrived (absent = not recorded) and the window's last year */
  outcome?: { arrived: Map<number, number>; by: number };
  /** Today's lists: GBIF's evidence per species, and the place it was checked in */
  seen?: Map<number, SeenRow>;
  country?: string;
  /** the place the list is for: its GRIIS checklist is what "On GRIIS" links to */
  place?: number;
  header?: ReactNode;
}) {
  const narrow = useMediaQuery(NARROW_ROW);
  const checklist = place === undefined ? null : griisChecklist(place);
  return (
    <List hasDividers density="spacious" header={header}>
      {rows.map((r, i) => {
        const ev = seen?.get(r.id);
        const there = !!ev && ev.records > 0;
        // a few GBIF records here, too few to set it aside: said in a quiet line, not as "none"
        const some = !there ? few?.get(r.id) : undefined;
        return (
          <ListItem
            key={r.id}
            itemKey={r.id}
            isSelected={onSelect ? selected === r.id : undefined}
            onClick={onSelect ? () => onSelect(r.id) : undefined}
            align="first-line"
            startContent={<span className={ranked && i < 3 ? "rank top" : "rank"}>{ranked ? i + 1 : "–"}</span>}
            label={<SpeciesName name={r.name} common={r.common} />}
            description={
              <VStack gap={1}>
                {r.common && <Text type="supporting" color="secondary"><i>{r.name}</i></Text>}
                <HStack gap={1.5} vAlign="center" wrap="wrap">
                  <GroupToken group={r.group} fine={r.fine} />
                  {r.spread > 0 && <Text type="supporting" color="secondary">in {r.spread} {r.spread === 1 ? "place" : "places"}</Text>}
                  {r.possiblyNative && <Token size="sm" color="yellow" label="Possibly native here" />}
                  {there && <><Token size="sm" color="yellow" label={`GBIF: ${ev!.records.toLocaleString("en")} records in ${country}`} /><Text type="supporting" color="secondary">on {GBIF_CHECKED_LABEL}</Text></>}
                  {ev?.griis && checklist && (
                    <a className="griis-link" href={checklist.url} target="_blank" rel="noreferrer" title={`${checklist.title}, fetched ${dayLabel(checklist.fetchedAt)}${checklist.doi ? ` (doi:${checklist.doi})` : ""}. Opens the checklist on GBIF.`}>
                      <Token size="sm" color="yellow" label={`On GRIIS ${country}`} />
                    </a>
                  )}
                  {ev && !there && !some && ev.checked && ev.scope && <><Token size="sm" color={ev.griis ? "gray" : "green"} label={`GBIF: none in ${country}`} /><Text type="supporting" color="secondary">on {GBIF_CHECKED_LABEL}</Text></>}
                  {tags?.(r)}
                </HStack>
                {some ? <Text type="supporting" color="secondary"><span className="gbif-few">{fewNote(some)}</span></Text> : null}
                {r.via.length > 0 ? <Text type="supporting">Would come from {fromLine(r)}</Text> : noRoutes ? <Text type="supporting" color="secondary">{noRoutes}</Text> : null}
                {narrow && trailing && <div className="row-trailing">{trailing(r, i)}</div>}
              </VStack>
            }
            endContent={
              <HStack gap={3} vAlign="center">
                {outcome && ranked ? <Outcome year={outcome.arrived.get(r.id) ?? null} by={outcome.by} /> : ranked ? <Compare score={r.score} max={max} rank={i + 1} /> : null}
                {!narrow && trailing?.(r, i)}
              </HStack>
            }
          />
        );
      })}
    </List>
  );
}
