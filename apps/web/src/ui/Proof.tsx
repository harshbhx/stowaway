// The proof, in parts the start page and the judges' page share: Spain's insect list made in 2000 with what
// really arrived, the graded hit rates, and the ledger of Relate features.
import { useEffect, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Code } from "@astryxdesign/core/Code";
import { Divider } from "@astryxdesign/core/Divider";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { StackItem } from "@astryxdesign/core/Stack";
import { Table, proportional, type TableColumn } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { engine, useEngine } from "../engine/client";
import type { WatchRow } from "../engine/types";
import type { Scorecard } from "../lib/data";
import { NEAR_KM } from "../lib/near";
import { Tally } from "./kit";
import { SpeciesList } from "./app/SpeciesList";

const SPAIN = 80;

/** The live board under the hero: Spain's insects as forecast with records up to 2000, then what really arrived. */
export function HeroBoard() {
  const { info, stage } = useEngine();
  const [rows, setRows] = useState<WatchRow[] | null>(null);
  const [arrived, setArrived] = useState<Map<number, number> | null>(null);
  const [ms, setMs] = useState(0);
  useEffect(() => {
    if (!info) return;
    let live = true;
    (async () => {
      await engine.routes(2000);
      const wl = await engine.query<WatchRow>("watchlist", { place: SPAIN, asOf: 2000, limit: 20, group: "insects", fine: null });
      const top = wl.rows.filter((r) => !r.possiblyNative).slice(0, 5);
      if (!live) return;
      setRows(top);
      setMs(wl.ms);
      await new Promise((r) => setTimeout(r, 1500));
      const rev = await engine.query<{ id: number; arrived: number }>("reveal", { place: SPAIN, asOf: 2000, ids: top.map((r) => r.id) });
      if (live) setArrived(new Map(rev.rows.map((r) => [r.id, r.arrived])));
    })().catch(() => {});
    return () => {
      live = false;
    };
  }, [info]);
  const max = rows?.[0]?.score ?? 1;

  return (
    <section aria-labelledby="hero-board">
      <Card padding={0}>
        <VStack gap={0}>
          <HStack gap={4} vAlign="start" wrap="wrap" padding={4}>
            <StackItem size="fill">
              <VStack gap={1}>
                <Heading level={3} id="hero-board">Spain's insect list, made with records up to 2000</Heading>
                <Text type="body" color="secondary">
                  The same query, run on the graph as it stood at the end of 2000: the five insects most likely to be recorded in Spain next. {arrived ? "The green dots mark what was recorded there by 2010." : "Then the next ten years are opened."}
                </Text>
              </VStack>
            </StackItem>
            <Button size="sm" label="Open this list" href="/watch?place=80&year=2000&group=insects" />
          </HStack>
          <Divider />
          <div aria-live="polite">
            {!rows ? (
              <VStack gap={2} padding={4}>
                {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} height={52} index={i} />)}
                <Text type="supporting" color="secondary">{info ? "Asking the graph" : stage.label}</Text>
              </VStack>
            ) : (
              <div className="species-list">
                <SpeciesList rows={rows} max={max} outcome={arrived ? { arrived, by: 2010 } : undefined} />
              </div>
            )}
          </div>
          {rows && (
            <>
              <Divider />
              <VStack padding={4}>
                <Text type="supporting" color="secondary">Asked of Relate in this tab: <code>queries/watchlist.cypher</code> answered in {ms.toFixed(0)} ms. No server was involved.</Text>
              </VStack>
            </>
          )}
        </VStack>
      </Card>
    </section>
  );
}

export const LEDGER: [string, string, string][] = [
  ["Single-file store", "The whole graph is one 7.6 MB file anyone can open. Sealed capsules for 1980 to 2010 hold nothing after their year.", "data/stowaway.rl"],
  ["Cypher", "Routes are learned and species are ranked by queries running inside Relate; each capsule learns from its own records.", "queries/learn/*.cypher"],
  ["WebAssembly and OPFS", "This site rebuilds the same graph in a worker and keeps it in browser storage. No server, no account.", "@relate/relate-wasm"],
  ["Full-text index", "Find a species by its scientific or common name.", "search_species.cypher"],
  ["Vector index", "Find species whose spread across the world looks like another's.", "spreads_like.cypher"],
  ["Point index", `What is already within ${NEAR_KM} km of your border.`, "near_border.cypher"],
  ["Transactions", "The what-if writes a sighting, re-scores and removes it inside one statement.", "whatif.cypher"],
  ["Agent tools", "Ask STOWAWAY: an agent answers in plain words by calling 14 tools on the graph in this tab, and shows every query. It can act too: a what-if, a shortlist, a CSV.", "src/agent/registry.ts"],
  ["Tool-call provenance", "Every lookup the agent makes is kept as a ToolCall node, linked to the places and species it touched and to the answer written from it, under a NODE KEY. It stays in browser storage, and you can read it back on the agent's trail.", "queries/trail/*.cypher"],
  ["MCP servers", "The same tools for Claude Code, Claude Desktop or Cursor; and Relate's own read-only MCP server on a sealed capsule, for an agent that can't see the future.", "agent/*.mcp.json"],
];

export function Graded({ y }: { y: Scorecard["years"][string] }) {
  return (
    <div style={{ display: "grid", gap: 14 }}>
      <Heading level={3}>Made with records up to {y.year}, graded on {y.window[0]} to {y.window[1]}</Heading>
      <Tally
        decimals={2}
        rows={[
          { label: "Route graph", value: y.relate.p100, series: "graph" },
          { label: "Neighbour rule", value: y.methods.neighbour.p100, series: "neighbour" },
          { label: "Size rule", value: y.methods.size.p100, series: "size" },
          { label: "Chance", value: y.chance_per_100, series: "chance" },
        ]}
      />
    </div>
  );
}

type LedgerRow = { feature: string; use: string; where: string };
const LEDGER_COLUMNS: TableColumn<LedgerRow>[] = [
  { key: "feature", header: "Relate feature", width: proportional(1), renderCell: (r) => <Text weight="medium">{r.feature}</Text> },
  { key: "use", header: "What STOWAWAY does with it", width: proportional(2.4), renderCell: (r) => <Text color="secondary">{r.use}</Text> },
  { key: "where", header: "Where", width: proportional(1.2), renderCell: (r) => <Code>{r.where}</Code> },
];

export function RelateLedger() {
  const rows = LEDGER.map(([feature, use, where]) => ({ feature, use, where }));
  return <Table<LedgerRow> data={rows} columns={LEDGER_COLUMNS} idKey="feature" />;
}
