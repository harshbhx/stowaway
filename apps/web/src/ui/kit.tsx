// STOWAWAY's own parts. DESIGN.md lists each one, what it is for and where its pattern comes from.
import type { CSSProperties, ReactNode } from "react";
import { Badge } from "@astryxdesign/core/Badge";
import { Banner } from "@astryxdesign/core/Banner";
import { CodeBlock } from "@astryxdesign/core/CodeBlock";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Text } from "@astryxdesign/core/Text";
import { VisuallyHidden } from "@astryxdesign/core/VisuallyHidden";
import { VStack } from "@astryxdesign/core/VStack";
import { Link, type LinkProps } from "@astryxdesign/core/Link";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { building, useEngine } from "../engine/client";
import { Pip } from "./pip/Pip";

/** An inline link that takes the size and weight of the sentence it sits in. */
export function A(props: LinkProps) {
  return <Link type="inherit" {...props} />;
}

/* ------------------------------------------------------------------ page furniture */
/** The head of a page: its name, one sentence, and whatever the page is steered with. */
export function PageHead({ title, children, end, controls }: { title: ReactNode; children?: ReactNode; end?: ReactNode; controls?: ReactNode }) {
  return (
    <div className="page-head">
      <div className="wrap">
        <VStack gap={4}>
          <HStack gap={4} vAlign="center" hAlign="between" wrap="wrap">
            <Heading level={1} type="display-3">{title}</Heading>
            {end}
          </HStack>
          {children && <div className="lede"><Text type="large" color="secondary" weight="normal">{children}</Text></div>}
          {controls}
        </VStack>
      </div>
    </div>
  );
}

export function SectionHead({ title, children, id }: { title: ReactNode; children?: ReactNode; id?: string }) {
  return (
    <VStack gap={2}>
      <Heading level={2} id={id}>{title}</Heading>
      {children && <div className="lede"><Text type="body" color="secondary">{children}</Text></div>}
    </VStack>
  );
}

/** The head of a section on the site (start page, judges): a display heading and one or two sentences beside it
 *  when there is room (`split`), under it otherwise. */
export function SiteHead({ id, title, children, split = false }: { id: string; title: ReactNode; children?: ReactNode; split?: boolean }) {
  const head = <Heading level={2} type="display-2" id={id}>{title}</Heading>;
  const lede = children && <div className="lede"><Text type="large" color="secondary" weight="normal">{children}</Text></div>;
  if (!lede) return head;
  return split ? <Grid columns={{ minWidth: 340, max: 2 }} gap={6} align="start">{head}{lede}</Grid> : <VStack gap={3}>{head}{lede}</VStack>;
}

/** A published hash: an Astryx code block, wrapped, with a copy button, so anyone can check it. */
export function Hash({ title, value }: { title: string; value: string }) {
  return <CodeBlock code={value} title={title} isWrapped size="sm" width="100%" />;
}

/** A caveat or an explanation. `caution` is for things that change how far to trust a number. */
export function Note({ tone = "info", title, children }: { tone?: "info" | "caution"; title: ReactNode; children?: ReactNode }) {
  return <Banner status={tone === "caution" ? "warning" : "info"} title={title} description={children} />;
}


/* ------------------------------------------------------------------ stamp and verdict */
export function Verdict({ result }: { result: "PASS" | "FAIL" }) {
  return (
    <span className={`verdict ${result === "PASS" ? "pass" : "fail"}`}>
      <Badge variant={result === "PASS" ? "success" : "error"} label={result === "PASS" ? "Passed" : "Failed"} icon={<Icon icon={result === "PASS" ? "check" : "warning"} size="sm" color="inherit" />} />
      <VisuallyHidden> the pre-registered test</VisuallyHidden>
    </span>
  );
}

/** A check that passed or didn't, as Astryx says a status: a dot and the words. */
export function Check({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <HStack gap={1.5} vAlign="center">
      <StatusDot variant={ok ? "success" : "warning"} label={ok ? "Passed" : "Missed"} />
      <Text type="supporting" color="secondary">{children}</Text>
    </HStack>
  );
}

/* ------------------------------------------------------------------ charts that count in squares */
export type Series = "graph" | "neighbour" | "size" | "partial" | "chance";

/** One row per method; every square is one unit. `slots` draws the empty places up to a known total. */
export function Tally({ rows, slots, decimals }: { rows: { label: string; value: number; series: Series }[]; slots?: number; decimals?: number }) {
  return (
    <div className="tally">
      {rows.map((r) => {
        const full = Math.floor(r.value + 1e-9);
        const part = r.value - full;
        return (
          <div className="tally-row" key={r.label}>
            <span>{r.label}</span>
            <span className={`units fill-${r.series}${slots != null ? " slots" : ""}`} style={slots != null ? ({ "--slots": slots } as CSSProperties) : undefined} aria-hidden="true">
              {Array.from({ length: full }, (_, i) => <i className="unit" key={i} style={{ "--i": i } as CSSProperties} />)}
              {part > 0.02 && <i className="unit part" style={{ "--part": `${Math.round(part * 100)}%`, "--i": full } as CSSProperties} />}
              {slots != null && Array.from({ length: Math.max(0, slots - full - (part > 0.02 ? 1 : 0)) }, (_, i) => <i className="unit empty" key={`e${i}`} />)}
            </span>
            <span className="tally-val">{decimals != null ? r.value.toFixed(decimals) : Number.isInteger(r.value) ? r.value : r.value.toFixed(2)}</span>
          </div>
        );
      })}
    </div>
  );
}

export function Intervals({ rows }: { rows: { label: string; mean: number; lo: number; hi: number; series: Series }[] }) {
  const max = Math.max(...rows.map((r) => r.hi)) * 1.05;
  return (
    <div className="tally" role="img" aria-label={rows.map((r) => `${r.label} ${r.mean.toFixed(2)}, 95% interval ${r.lo.toFixed(2)} to ${r.hi.toFixed(2)}`).join("; ")}>
      {rows.map((r) => (
        <div className="tally-row" key={r.label}>
          <span>{r.label}</span>
          <span className={`ci-track fill-${r.series}`}>
            <i className="ci-range" style={{ left: `${(r.lo / max) * 100}%`, width: `${((r.hi - r.lo) / max) * 100}%` }} />
            <i className="ci-dot" style={{ left: `${(r.mean / max) * 100}%` }} />
          </span>
          <span className="tally-val">{r.mean.toFixed(2)}</span>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ loader */
const STEPS: [string[], string][] = [
  [["manifest", "open"], "Opening browser storage"],
  [["download"], "Downloading 79,621 first records"],
  [["places", "species"], "Building the graph in Relate"],
  [["indexes", "routes"], "Indexing names, spreads and places"],
];

/** The first visit: Relate builds the graph in this tab. Shows each step, so the wait reads as progress. */
export function Loader({ title = "Getting the records ready" }: { title?: string }) {
  const { stage, error } = useEngine();
  const at = STEPS.findIndex(([s]) => s.includes(stage.stage));
  return (
    <div className="loader-card" role="status" aria-live="polite">
      <Pip mood={error ? "concerned" : "searching"} size={88} />
      <Heading level={2}>{error ? "Relate could not start" : title}</Heading>
      {error ? (
        <Note tone="caution" title="The graph engine failed">{error}</Note>
      ) : (
        <>
          {building(stage.stage) && (
            <ol className="load-steps">
              {STEPS.map(([, label], i) => (
                <li key={label} data-state={at > i || stage.stage === "ready" ? "done" : at === i ? "now" : "next"}>{label}</li>
              ))}
            </ol>
          )}
          <div style={{ width: "100%" }}><ProgressBar label={stage.label} value={Math.round(stage.pct * 100)} max={100} /></div>
          <Text as="p" type="supporting">
            {building(stage.stage)
              ? "First visit only. Your browser keeps the graph, so next time it opens in a few seconds. Nothing you do here leaves this tab."
              : "Starting Relate in this tab and opening the graph your browser keeps. Nothing you do here leaves this tab."}
          </Text>
          <div className="loader-aside"><Text as="p" type="supporting" color="primary">While you wait: most of these species travelled with people, in cargo, soil, plants for sale or the water ships carry. Each record is the year one was first written down in a new place.</Text></div>
        </>
      )}
    </div>
  );
}
