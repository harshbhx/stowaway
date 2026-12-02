import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Heading } from "@astryxdesign/core/Heading";
import { Table } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { engine, useEngine } from "../engine/client";
import type { QueryResult } from "../engine/types";
import { usePlaces, yearLabel } from "../lib/data";
import { PlacePicker, YearControl } from "../ui/controls";
import { Eyebrow, Loader, Note } from "../ui/kit";
import { QueryStrip } from "../ui/query";
import { RouteMap } from "../ui/RouteMap";

interface RouteRow { id: number; name: string; group: string; q: number; moved: number; eligible: number; lat: number; lon: number }
interface NearRow { id: number; name: string; group: string; km: number; near: string[] }

export function Routes() {
  const places = usePlaces();
  const { info } = useEngine();
  const [sp, setSp] = useSearchParams();
  const place = Number(sp.get("place") ?? 80);
  const year = Number(sp.get("year") ?? 2000);
  const [routes, setRoutes] = useState<QueryResult<RouteRow> | null>(null);
  const [near, setNear] = useState<QueryResult<NearRow> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const set = (k: string, v: string) => {
    const n = new URLSearchParams(sp);
    n.set(k, v);
    setSp(n, { replace: true });
  };

  useEffect(() => {
    if (!info) return;
    let live = true;
    setError(null);
    engine
      .routes(year)
      .then(() => Promise.all([
        engine.query<RouteRow>("routes_into", { place, asOf: year, limit: 30 }),
        engine.query<NearRow>("near_border", { place, asOf: year, km: 800, limit: 12 }),
      ]))
      .then(([r, n]) => live && (setRoutes(r), setNear(n)))
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [info, place, year]);

  if (!info || !places) return <div className="wrap" style={{ paddingBlock: 48 }}><Loader /></div>;
  const target = places.find((p) => p.id === place);
  // one arc per source place, strongest group
  const best = new Map<number, RouteRow>();
  for (const r of routes?.rows ?? []) if (!best.has(r.id) || best.get(r.id)!.q < r.q) best.set(r.id, r);
  const from = year === 2023 ? 2001 : year - 9;
  const until = year === 2023 ? 2010 : year;
  return (
    <div className="wrap split">
      <aside aria-label="Route settings">
        <VStack gap={2}>
          <Eyebrow>Routes</Eyebrow>
          <Heading level={1}>Where {target?.name}'s new species come from</Heading>
        </VStack>
        <PlacePicker places={places} value={place} onChange={(id) => set("place", String(id))} />
        <YearControl value={year} onChange={(y) => set("year", String(y))} />
        <Note title="What a route's strength means">
          The share of species that were in the source place (and not here) by {from - 1} and were first recorded here between {from} and {until}, smoothed towards the average so a few sightings can't make a strong route.
        </Note>
      </aside>
      <VStack gap={8}>
        {error && <Note tone="caution" title="The query failed">{error}</Note>}
        <RouteMap places={places} target={place} arcs={[...best.values()].map((r) => ({ from: r.id, weight: r.q, label: `${r.name} (${r.group}): ${r.q.toFixed(3)}` }))} />
        <VStack gap={3}>
          <Heading level={2}>Strongest routes into {target?.name}, learned {from} to {until}</Heading>
          <div className="scroll-x">
            <Table
              idKey="key"
              hasHover
              data={(routes?.rows ?? []).slice(0, 20).map((r) => ({ key: `${r.id}-${r.group}`, name: r.name, group: r.group, q: r.q.toFixed(3), moved: String(r.moved), eligible: String(r.eligible) }))}
              columns={[
                { key: "name", header: "From" },
                { key: "group", header: "Species group" },
                { key: "q", header: "Strength", align: "end" },
                { key: "moved", header: "Moved", align: "end" },
                { key: "eligible", header: "Could have", align: "end" },
              ]}
            />
          </div>
          <QueryStrip result={routes as QueryResult | null} />
        </VStack>
        <VStack gap={3}>
          <Heading level={2}>Already within 800 km, as of {yearLabel(year)}</Heading>
          <Text color="secondary">Closest first. Distance is between place centres, from Relate's point index.</Text>
          <div className="scroll-x">
            <Table
              idKey="id"
              hasHover
              data={(near?.rows ?? []).map((r) => ({ id: String(r.id), name: r.name, group: r.group, km: String(r.km), near: r.near.join(", ") }))}
              columns={[
                { key: "name", header: "Species", renderCell: (r) => <span className="sci">{r.name}</span> },
                { key: "group", header: "Group" },
                { key: "km", header: "km", align: "end" },
                { key: "near", header: "Nearest places" },
              ]}
            />
          </div>
          <QueryStrip result={near as QueryResult | null} />
        </VStack>
      </VStack>
    </div>
  );
}
