// "What if this route closed?" beside a picked route on the map: Relate ranks the place's list, takes the route
// out, ranks it again and puts it back, all in one statement (queries/close_route.cypher). Shows the two lists
// side by side in words and numbers, and says the graph is unchanged. Nothing here moves: the answer replaces
// the button's own space and no animation runs, so reduced motion needs no special case.
import { useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Table, pixel, proportional, type TableColumn } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { useEngineStatus } from "../../engine/client";
import { closeRoute, compare, TOP, type Change, type Closed, type Comparison } from "../../lib/closeRoute";
import { the, plural } from "../../lib/names";
import { QueryStrip } from "../query";

interface Props {
  from: number;
  fromName: string;
  place: number;
  placeName: string;
  year: number;
  group: string | null;
}

type Row = { id: number; name: string; before: string; after: string } & Record<string, unknown>;

const COLUMNS: TableColumn<Row>[] = [
  { key: "name", header: "Species", width: proportional(1), renderCell: (r) => <Text type="body">{r.name}</Text> },
  { key: "before", header: "Before", width: pixel(64), align: "end", renderCell: (r) => <Text type="body" hasTabularNumbers>{r.before}</Text> },
  { key: "after", header: "After", width: pixel(64), align: "end", renderCell: (r) => <Text type="body" hasTabularNumbers>{r.after}</Text> },
];

const rank = (n: number | null) => (n === null ? "out" : `${n}`);
const names = (c: Change[], max = 4) => {
  const list = c.slice(0, max).map((x) => x.name);
  return list.join(", ") + (c.length > max ? ` and ${c.length - max} more` : "");
};

/** The comparison in plain sentences: only the ones that have something to say. */
function sentences(c: Comparison, placeName: string, fromName: string): string[] {
  const out: string[] = [];
  if (c.dropped.length) out.push(`${plural(c.dropped.length, "name")} drop${c.dropped.length === 1 ? "s" : ""} out of ${placeName}'s top ${TOP}: ${names(c.dropped)}.`);
  const moved = c.up.filter((x) => x.before !== null);
  if (moved.length) out.push(`${plural(moved.length, "name")} move${moved.length === 1 ? "s" : ""} up: ${moved.slice(0, 3).map((x) => `${x.name} from ${x.before} to ${x.after}`).join(", ")}${moved.length > 3 ? ` and ${moved.length - 3} more` : ""}.`);
  const entered = c.up.filter((x) => x.before === null);
  if (entered.length) out.push(`${plural(entered.length, "name")} come${entered.length === 1 ? "s" : ""} into the top ${TOP}: ${names(entered)}.`);
  if (c.down.length) out.push(`${plural(c.down.length, "name")} move${c.down.length === 1 ? "s" : ""} down: ${c.down.slice(0, 3).map((x) => `${x.name} from ${x.before} to ${x.after}`).join(", ")}${c.down.length > 3 ? ` and ${c.down.length - 3} more` : ""}.`);
  if (!out.length) out.push(`Nothing in ${placeName}'s top ${TOP} changes: the species at the top reach it by other routes too, so ${fromName} is not holding any of them up.`);
  else out.push(`${plural(c.unchanged, "name")} keep${c.unchanged === 1 ? "s" : ""} the same place.`);
  return out;
}

export function CloseRoute({ from, fromName, place, placeName, year, group }: Props) {
  const { info } = useEngineStatus();
  const [state, setState] = useState<{ phase: "idle" } | { phase: "running" } | { phase: "error"; message: string } | { phase: "done"; got: Closed }>({ phase: "idle" });
  const run = () => {
    setState({ phase: "running" });
    closeRoute({ from, place, year, group })
      .then((got) => setState({ phase: "done", got }))
      .catch((e: Error) => setState({ phase: "error", message: e.message }));
  };
  const c = state.phase === "done" ? compare(state.got.row) : null;
  const rows: Row[] = c ? c.rows.map((x) => ({ id: x.id, name: x.common ? `${x.common} (${x.name})` : x.name, before: rank(x.before), after: rank(x.after) })) : [];
  return (
    <VStack gap={3}>
      <div>
        <Button
          size="sm"
          label={state.phase === "running" ? (info ? "Closing the route in Relate" : "Waiting for the graph to open") : state.phase === "error" ? "Try again" : "What if this route closed?"}
          isDisabled={state.phase === "running"}
          onClick={run}
        />
      </div>
      <div role="status" aria-live="polite">
        {state.phase === "error" && <Banner status="error" title="That didn't run" description={state.message} />}
        {c && state.phase === "done" && (
          <VStack gap={3}>
            <Text type="body" weight="medium">If nothing could move from {the(fromName)} into {placeName}:</Text>
            {sentences(c, placeName, the(fromName)).map((s) => <Text key={s} type="body">{s}</Text>)}
            <Table<Row> data={rows} columns={COLUMNS} idKey="id" density="compact" />
            <Text type="supporting" color="secondary">
              Rank in {placeName}'s list for {year === 2023 ? "today" : year}, top {TOP}, before and after. This ran as one statement in a transaction that was rolled back: it set {plural(c.closed, "route")} from {the(fromName)} to zero, ranked the list again and put {c.restored === c.closed ? "it back" : `${plural(c.restored, "route")} back`}, so the graph is unchanged.
            </Text>
            <QueryStrip result={state.got.result} />
          </VStack>
        )}
      </div>
    </VStack>
  );
}
