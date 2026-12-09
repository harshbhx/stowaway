// STOWAWAY's own parts. DESIGN.md lists each one, what it is for and where its pattern comes from.
import type { ComponentProps, CSSProperties, ReactNode } from "react";
import { Badge } from "@astryxdesign/core/Badge";
import { Banner } from "@astryxdesign/core/Banner";
import { Card } from "@astryxdesign/core/Card";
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
import { useEngine } from "../engine/client";
import { Pip } from "./pip/Pip";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Bar, isFirstVisit, isReopen, useTween } from "./app/Progress";

/** An inline link that takes the size and weight of the sentence it sits in. */
export function A(props: LinkProps) {
  return <Link type="inherit" {...props} />;
}

/* ------------------------------------------------------------------ page furniture */
type IconType = ComponentProps<typeof Icon>["icon"];

/** One fact of a page's context: what it is about (a place, a species), when (the year the records run to), and how
 *  much (the scope). Said quietly under a page's title, the same way on every page (DESIGN.md section 5). */
export interface ContextItem {
  icon?: IconType;
  label: ReactNode;
}

/** The line under a page's title that says where and when its answer is about, as short facts. */
export function PageContext({ items }: { items: (ContextItem | null | false | undefined)[] }) {
  const shown = items.filter((x): x is ContextItem => !!x);
  if (!shown.length) return null;
  return (
    <ul className="page-context" aria-label="What this page is about">
      {shown.map((c, i) => (
        <li key={i}>
          {c.icon && <Icon icon={c.icon} size="sm" color="inherit" />}
          <span>{c.label}</span>
        </li>
      ))}
    </ul>
  );
}

/** The head of a site page (the scorecard, the engine room), in the same grammar as an app page's header: the
 *  section it belongs to above the title, one or two sentences on what it is for, the facts it is about, its actions
 *  at the end of the title's row, and whatever it is steered with. */
export function PageHead({ title, children, end, controls, kind, context }: { title: ReactNode; children?: ReactNode; end?: ReactNode; controls?: ReactNode; kind?: ContextItem; context?: (ContextItem | null | false | undefined)[] }) {
  return (
    <div className="page-head">
      <div className="wrap">
        <VStack gap={4}>
          <HStack gap={4} vAlign="end" hAlign="between" wrap="wrap">
            <VStack gap={2}>
              {kind && (
                <span className="page-kind">
                  {kind.icon && <Icon icon={kind.icon} size="sm" color="inherit" />}
                  {kind.label}
                </span>
              )}
              <Heading level={1} type="display-3">{title}</Heading>
            </VStack>
            {end && <HStack gap={2} wrap="wrap">{end}</HStack>}
          </HStack>
          {children && <div className="lede"><Text type="large" color="secondary" weight="normal">{children}</Text></div>}
          {context && <PageContext items={context} />}
          {controls}
        </VStack>
      </div>
    </div>
  );
}

/** Where to go from the end of a page: a title, a sentence and two or three ways on. On the site's pages it is the
 *  start page's closing card (one soft light); on an app page a quiet row with a hairline above it. */
export function NextSteps({ title, children, actions, quiet = false }: { title: ReactNode; children?: ReactNode; actions: ReactNode; quiet?: boolean }) {
  const body = (
    <VStack gap={4}>
      <VStack gap={1}>
        <Heading level={2} type={quiet ? undefined : "display-3"}>{title}</Heading>
        {children && <Text color="secondary">{children}</Text>}
      </VStack>
      <HStack gap={2} wrap="wrap">{actions}</HStack>
    </VStack>
  );
  return quiet ? (
    <nav className="next-quiet" aria-label="Next">{body}</nav>
  ) : (
    <nav className="next-card" aria-label="Next">
      <Card padding={6}>{body}</Card>
    </nav>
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
  [["manifest", "open"], "Download Relate, the graph engine"],
  [["download"], "Download 79,621 first records"],
  [["places", "species"], "Build the graph in your browser"],
  [["indexes", "routes"], "Index names, routes and places"],
];

/** The first visit: Relate builds the graph in this tab. Each step ticks off as it finishes and the bar glides,
 *  so the wait reads as progress. A reopen from browser storage shows just the bar. */
/** A part of a page that has content around it but isn't in yet: it keeps the exact space of what comes, still
 *  and quiet (no shimmer), so the page doesn't look like it is loading again. Placeholders that shimmer are for a
 *  page's very first frame only. */
export function Pending({ height, width = "100%" }: { height: number; width?: number | string }) {
  return <span className="pending" aria-hidden="true" style={{ height, width }} />;
}

/** Several pending rows, for a list that isn't in yet. */
export function PendingRows({ rows, height, note }: { rows: number; height: number; note?: string }) {
  return (
    <div className="pending-rows">
      {note && <Text type="supporting" color="secondary">{note}</Text>}
      {Array.from({ length: rows }, (_, i) => <Pending key={i} height={height} />)}
    </div>
  );
}

export function Loader({ title = "Getting the records ready" }: { title?: string }) {
  const { stage, error } = useEngine();
  // a tab building its own copy because another tab holds the kept graph is not a first visit: no first-visit steps
  const first = isFirstVisit(stage) && !stage.note;
  // reopening the graph a browser keeps takes a moment, not a story: the page's outline, and the top line
  if (!error && isReopen(stage)) {
    return (
      <div className="loader-quiet" role="status" aria-label={title}>
        {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} height={64} index={i} />)}
      </div>
    );
  }
  const at = STEPS.findIndex(([s]) => s.includes(stage.stage));
  const pct = Math.round(stage.pct * 100);
  return (
    <div className="loader-card" role="status" aria-live="polite">
      <div className="loader-pip"><Pip mood={error ? "concerned" : "searching"} size={72} /></div>
      <VStack gap={1} hAlign="center">
        <Heading level={2}>{error ? "Relate could not start" : title}</Heading>
        {!error && <Text type="supporting">{stage.note ?? (first ? "First visit only. Next time it opens in a few seconds." : "Opening the graph your browser keeps.")}</Text>}
      </VStack>
      {error ? (
        <Note tone="caution" title="The graph engine failed">{error}</Note>
      ) : (
        <>
          {first && (
            <ol className="load-steps">
              {STEPS.map(([, label], i) => {
                const state = at > i || stage.stage === "ready" ? "done" : at === i ? "now" : "next";
                return (
                  <li key={label} data-state={state}>
                    <span>{label}</span>
                    {state === "now" && <span className="load-now" aria-hidden="true">{stage.label.match(/\(([^)]+)\)$/)?.[1] ?? ""}</span>}
                  </li>
                );
              })}
            </ol>
          )}
          <div className="loader-bar">
            <Bar value={stage.stage === "manifest" && stage.pct < 0.01 ? null : pct} label={stage.label} />
            <span className="loader-pct" aria-hidden="true"><Tweened n={pct} />%</span>
          </div>
          <div className="loader-aside"><Text as="p" type="supporting">While you wait: most of these species travelled with people, in cargo, soil, plants for sale or the water ships carry. Each record is the year one was first written down in a new place. The records stay in this tab, and so does what you do here, apart from an anonymous count of the lists opened and any question you ask Claude.</Text></div>
        </>
      )}
    </div>
  );
}

function Tweened({ n }: { n: number }) {
  return <>{Math.round(useTween(n))}</>;
}
