// STOWAWAY's own components, composed from Astryx parts. DESIGN.md lists each one and what it is built from.
import { useState, type ReactNode } from "react";
import { Badge } from "@astryxdesign/core/Badge";
import { Banner } from "@astryxdesign/core/Banner";
import { Card } from "@astryxdesign/core/Card";
import { CodeBlock } from "@astryxdesign/core/CodeBlock";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { HStack } from "@astryxdesign/core/HStack";
import { Heading } from "@astryxdesign/core/Heading";
import { Icon } from "@astryxdesign/core/Icon";
import { Link, type LinkProps } from "@astryxdesign/core/Link";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Table } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { useEngine } from "../engine/client";
import type { QueryResult } from "../engine/types";
import { cypher } from "./cypher";

/** An inline link that takes the size and weight of the sentence it sits in. */
export function A(props: LinkProps) {
  return <Link type="inherit" {...props} />;
}

/* ------------------------------------------------------------------ page furniture */
export function Eyebrow({ children }: { children: ReactNode }) {
  return <span className="eyebrow">{children}</span>;
}

export function PageHeader({ eyebrow, title, children, end }: { eyebrow: string; title: ReactNode; children?: ReactNode; end?: ReactNode }) {
  return (
    <VStack gap={3}>
      <Eyebrow>{eyebrow}</Eyebrow>
      <HStack gap={6} vAlign="center" hAlign="between" wrap="wrap">
        <Heading level={1}>{title}</Heading>
        {end}
      </HStack>
      {children && <div className="prose"><Text type="large" color="secondary" as="p" display="block">{children}</Text></div>}
    </VStack>
  );
}

export function SectionHeader({ eyebrow, title, children, id }: { eyebrow?: string; title: ReactNode; children?: ReactNode; id?: string }) {
  return (
    <VStack gap={2}>
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <Heading level={2} id={id}>{title}</Heading>
      {children && <div className="prose"><Text color="secondary" as="p" display="block">{children}</Text></div>}
    </VStack>
  );
}

/** A caveat or an explanation. `caution` is for things that change how far to trust a number. */
export function Note({ tone = "info", title, children }: { tone?: "info" | "caution"; title: ReactNode; children?: ReactNode }) {
  return <Banner status={tone === "caution" ? "warning" : "info"} title={title} description={children} />;
}

export function Stat({ value, label, accent }: { value: ReactNode; label: ReactNode; accent?: boolean }) {
  return (
    <div className={accent ? "stat accent" : "stat"}>
      <b>{value}</b>
      <Text type="supporting" color="secondary">{label}</Text>
    </div>
  );
}

/* ------------------------------------------------------------------ stamp and verdict */
export function Stamp({ year, by, delay = 0 }: { year: number | null; by?: number; delay?: number }) {
  if (year == null) return <span className="stamp notyet">{by ? `not recorded by ${by}` : "not recorded"}</span>;
  return <span className="stamp" style={{ animationDelay: `${delay}ms` }}>ARRIVED {year}</span>;
}

export function Verdict({ result }: { result: "PASS" | "FAIL" }) {
  return (
    <span className={`verdict ${result === "PASS" ? "pass" : "fail"}`} role="img" aria-label={`Pre-registered test: ${result}`}>
      <Icon icon={result === "PASS" ? "check" : "warning"} size="lg" color="inherit" />
      {result}
    </span>
  );
}

/* ------------------------------------------------------------------ tally and interval bars */
export type Series = "graph" | "neighbour" | "size" | "partial";
export function Tally({ rows, max }: { rows: { label: string; value: number; series: Series }[]; max: number }) {
  return (
    <div className="tally">
      {rows.map((r) => (
        <div className="tally-row" key={r.label}>
          <Text type="supporting">{r.label}</Text>
          <span className="tally-bar" aria-hidden="true"><i className={`fill-${r.series}`} style={{ width: `${Math.max(2, (r.value / Math.max(max, 1e-9)) * 100)}%` }} /></span>
          <span className="num" style={{ textAlign: "end" }}>{Number.isInteger(r.value) ? r.value : r.value.toFixed(2)}</span>
        </div>
      ))}
    </div>
  );
}

export function Intervals({ rows }: { rows: { label: string; mean: number; lo: number; hi: number; series: Series }[] }) {
  const max = Math.max(...rows.map((r) => r.hi)) * 1.05;
  return (
    <div className="tally" role="img" aria-label={rows.map((r) => `${r.label} ${r.mean.toFixed(2)}, 95% interval ${r.lo.toFixed(2)} to ${r.hi.toFixed(2)}`).join("; ")}>
      {rows.map((r) => (
        <div className="tally-row" key={r.label}>
          <Text type="supporting">{r.label}</Text>
          <span className="ci-track">
            <i className={`ci-range fill-${r.series}`} style={{ left: `${(r.lo / max) * 100}%`, width: `${((r.hi - r.lo) / max) * 100}%` }} />
            <i className={`ci-dot fill-${r.series}`} style={{ left: `${(r.mean / max) * 100}%` }} />
          </span>
          <span className="num" style={{ textAlign: "end" }}>{r.mean.toFixed(2)}</span>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ Cypher */
export function Cypher({ code, title }: { code: string; title?: string }) {
  return <CodeBlock code={code.trim()} language={cypher} title={title} size="sm" width="100%" maxHeight={420} />;
}

/** "Relate ran this": the query file, its parameters, row count and time, with the Cypher behind it. */
export function QueryStrip({ result, note }: { result: QueryResult | null; note?: string }) {
  const [open, setOpen] = useState(false);
  if (!result) return null;
  const params = Object.entries(result.params)
    .filter(([, v]) => v !== null && v !== undefined)
    .map(([k, v]) => `$${k}=${Array.isArray(v) ? `[${v.length} ids]` : JSON.stringify(v)}`)
    .join("  ");
  return (
    <Card padding={3} variant="muted">
      <Collapsible
        isOpen={open}
        onOpenChange={setOpen}
        trigger={
          <HStack gap={3} vAlign="center" wrap="wrap">
            <StatusDot variant="success" label="Ran in Relate, in this tab" />
            <Text type="code" size="sm">queries/{result.name}.cypher</Text>
            <Text type="supporting" color="secondary" hasTabularNumbers>{result.rows.length} rows · {result.ms.toFixed(0)} ms{note ? ` · ${note}` : ""}</Text>
          </HStack>
        }
      >
        <VStack gap={2} paddingBlockStart={3}>
          {params && <Text type="code" size="xsm" color="secondary" wordBreak="break-all">{params}</Text>}
          <Cypher code={result.query} />
        </VStack>
      </Collapsible>
    </Card>
  );
}

/* ------------------------------------------------------------------ engine status and loader */
export function EngineChip() {
  const { info, stage, error } = useEngine();
  if (error) return <Badge variant="error" label="Relate failed to start" />;
  if (!info) return <Badge variant="neutral" label={`Loading the graph ${Math.round(stage.pct * 100)}%`} />;
  return <Badge variant="success" label={`Relate ${info.version} · ${info.nodes.toLocaleString()} nodes`} />;
}

export function Loader({ title = "Loading the graph into this tab" }: { title?: string }) {
  const { stage, error } = useEngine();
  return (
    <Card>
      <div className="loader" role="status" aria-live="polite">
        <img src="/brand/gif/mark-peek.gif" alt="" width={112} height={112} />
        <Heading level={3}>{error ? "Relate could not start" : title}</Heading>
        {error ? (
          <Note tone="caution" title="The graph engine failed">{error}</Note>
        ) : (
          <>
            <div style={{ width: "min(420px, 100%)" }}>
              <ProgressBar label={stage.label} value={Math.round(stage.pct * 100)} max={100} />
            </div>
            <div className="prose">
              <Text type="supporting" color="secondary" as="p" display="block">
                The first visit downloads 79,621 first sightings and builds the graph with Relate's WebAssembly build. Your browser keeps it, so the next visit opens straight away.
              </Text>
            </div>
          </>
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
    <div className="scroll-x">
      <Table data={data} idKey="__row" density="compact" columns={cols.map((c) => ({ key: c, header: c }))} />
    </div>
  );
}
