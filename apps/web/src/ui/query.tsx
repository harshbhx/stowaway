// Everything that shows a Relate query and its answer. Kept apart from kit.tsx so the landing page
// doesn't have to load the code highlighter and the table.
import { useState } from "react";
import { Card } from "@astryxdesign/core/Card";
import { CodeBlock } from "@astryxdesign/core/CodeBlock";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Link } from "@astryxdesign/core/Link";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Table } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { QueryResult } from "../engine/types";
import { cypher } from "./cypher";
import { Layers, Play } from "./icons";
import { runItHref } from "./runLink";

/* ------------------------------------------------------------------ Cypher */
export function Cypher({ code, title }: { code: string; title?: string }) {
  return <CodeBlock code={code.trim()} language={cypher} title={title} size="sm" width="100%" maxHeight={420} />;
}

/** What QueryStrip shows: a full result, or the trace of one (its row count instead of its rows). */
export type QueryLike = Pick<QueryResult, "name" | "query" | "params" | "ms" | "precomputed" | "verified"> & { rows: unknown[] | number };

/** Named queries live in queries/; "console" and "cypher" are queries written on the spot. */
const where = (name: string) => (name === "console" || name === "cypher" ? "Cypher written for this question" : `queries/${name}.cypher`);

/** "Relate ran this": the query file, its parameters, row count and time, with the Cypher behind it; and, for a read
 *  query, "Run it yourself", which opens the same query in the engine room with its parameters written in, to edit and
 *  run again in this tab (ui/runLink.ts). */
export function QueryStrip({ result, note, runnable = true }: { result: QueryLike | null; note?: string; /** false where the strip is already in the console */ runnable?: boolean }) {
  const [open, setOpen] = useState(false);
  if (!result) return null;
  const count = typeof result.rows === "number" ? result.rows : result.rows.length;
  const params = Object.entries(result.params)
    .filter(([, v]) => v !== null && v !== undefined)
    .map(([k, v]) => `$${k}=${Array.isArray(v) ? `[${v.length} ids]` : JSON.stringify(v)}`)
    .join("  ");
  const run = runnable ? runItHref(result) : null;
  const plan = runnable ? runItHref(result, "plan") : null;
  return (
    <Card padding={3} variant="muted">
      <div className={run ? "qstrip has-run" : "qstrip"}>
        <Collapsible
          isOpen={open}
          onOpenChange={setOpen}
          trigger={
            <HStack gap={3} vAlign="center" wrap="wrap">
              <StatusDot variant={result.precomputed ? "neutral" : "success"} label={result.precomputed ? "Computed by Relate from the same query; your tab is opening its own copy" : result.verified ? "Checked in Relate, in this tab" : "Ran in Relate, in this tab"} />
              <Text type="code" size="sm">{where(result.name)}</Text>
              <Text type="supporting" color="secondary" hasTabularNumbers>{count} {count === 1 ? "row" : "rows"} in {result.ms.toFixed(0)} ms{note ? `, ${note}` : ""}</Text>
            </HStack>
          }
        >
          <VStack gap={2} paddingBlockStart={3}>
            {params && <Text type="code" size="xsm" color="secondary" wordBreak="break-all">{params}</Text>}
            <Cypher code={result.query} />
          </VStack>
        </Collapsible>
        {run && (
          <span className="qstrip-run">
            {plan && (
              <Link href={plan} type="supporting" weight="medium" aria-label={`Plan: how Relate answers ${where(result.name)}, in the engine room`}>
                <HStack gap={1} vAlign="center"><Icon icon={Layers} size="sm" color="inherit" /><span>Plan</span></HStack>
              </Link>
            )}
            <Link href={run} type="supporting" weight="medium" aria-label={`Run it yourself in the engine room: ${where(result.name)}`}>
              <HStack gap={1} vAlign="center"><Icon icon={Play} size="sm" color="inherit" /><span>Run it yourself<span className="qstrip-more"> in the engine room</span></span></HStack>
            </Link>
          </span>
        )}
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ result table for arbitrary rows */
export function ResultTable({ result, max = 50 }: { result: QueryResult; max?: number }) {
  if (!result.rows.length) return <Text color="secondary">No rows.</Text>;
  const cols = result.columns.length ? result.columns : Object.keys(result.rows[0]);
  const show = (v: unknown) => (v == null ? "" : typeof v === "object" ? JSON.stringify(v).slice(0, 110) : typeof v === "number" && !Number.isInteger(v) ? v.toFixed(4) : String(v));
  const data = result.rows.slice(0, max).map((r, i) => ({ __row: String(i), ...Object.fromEntries(cols.map((c) => [c, show((r as Record<string, unknown>)[c])])) }));
  return (
    <div className="scroll-x" tabIndex={0}>
      <Table data={data} idKey="__row" density="compact" columns={cols.map((c) => ({ key: c, header: c }))} />
    </div>
  );
}
