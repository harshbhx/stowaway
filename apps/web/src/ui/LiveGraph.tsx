// A GraphView that asks Relate for its own rows: the top of one place's watch list, as a graph.
import { useEffect, useState } from "react";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { engine, useEngine } from "../engine/client";
import type { QueryResult, WatchRow } from "../engine/types";
import { GraphView } from "./GraphView";

export function LiveGraph({ place, placeName, year, group, onResult }: { place: number; placeName: string; year: number; group: string | null; onResult?: (r: QueryResult) => void }) {
  const { info } = useEngine();
  const [rows, setRows] = useState<WatchRow[] | null>(null);
  useEffect(() => {
    if (!info) return;
    let live = true;
    setRows(null);
    engine
      .routes(year)
      .then(() => engine.query<WatchRow>("watchlist", { place, asOf: year, limit: 20, group, fine: null }))
      .then((r) => {
        if (!live) return;
        setRows(r.rows);
        onResult?.(r as unknown as QueryResult);
      })
      .catch(() => live && setRows([]));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [info, place, year, group]);
  if (!rows) return <Skeleton height={420} />;
  if (!rows.length) return <Text as="p" color="secondary">No species have a route into {placeName} for this year and group.</Text>;
  return <GraphView rows={rows} target={placeName} />;
}
