// The routes behind a pick, as an Astryx table: the place each route starts from, how long the species
// has been there, and the route's strength in every 100. Used beside a watch list and a species' places.
import { Table, pixel, proportional, type TableColumn } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import type { Via } from "../../engine/types";
import { in100 } from "../PerHundred";

type Row = Via & Record<string, unknown>;

const COLUMNS: TableColumn<Row>[] = [
  { key: "place", header: "Route from", width: proportional(1), renderCell: (v) => <Text type="body">{v.place}</Text> },
  { key: "since", header: "Since", width: pixel(64), renderCell: (v) => <Text type="body" color="secondary" hasTabularNumbers>{v.since}</Text> },
  { key: "q", header: "In every 100", width: pixel(112), align: "end", renderCell: (v) => <Text type="body" hasTabularNumbers>{in100(v.q)}</Text> },
];

/** The strongest `limit` routes, strongest first. */
export function RoutesTable({ via, limit = 6 }: { via: Via[]; limit?: number }) {
  const rows = [...via].sort((a, b) => b.q - a.q).slice(0, limit) as Row[];
  return <Table<Row> data={rows} columns={COLUMNS} idKey="placeId" density="compact" />;
}
