// The engine island: a pill in the top bar that says what Relate is doing. It rests on the graph's size and
// stretches for a moment each time a query finishes, to name the query file, its rows and its time.
// Pattern: beUI "Dynamic Island" (the shell springs to the measured size of its content while the content
// cross-fades with a blur). Rewritten for one job; no Tailwind.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, LazyMotion, domAnimation, m, useReducedMotion } from "motion/react";
import { engine, useEngine } from "../engine/client";
import type { QueryResult } from "../engine/types";

const SHELL = { type: "spring", duration: 0.7, bounce: 0.2 } as const;
const CONTENT = { type: "spring", duration: 0.6, bounce: 0.3 } as const;

export function Island() {
  const { info, stage, error } = useEngine();
  const reduce = useReducedMotion();
  const [last, setLast] = useState<QueryResult | null>(null);
  const seen = useRef<QueryResult | null>(engine.last);
  const measure = useRef<HTMLSpanElement>(null);
  const [width, setWidth] = useState<number | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const off = engine.subscribe(() => {
      if (!engine.last || engine.last === seen.current) return;
      seen.current = engine.last;
      setLast(engine.last);
      clearTimeout(timer);
      timer = setTimeout(() => setLast(null), 2600);
    });
    return () => {
      off();
      clearTimeout(timer);
    };
  }, []);

  const state = error ? "error" : !info ? "loading" : last ? "query" : "idle";
  const view =
    state === "error" ? <>Relate could not start</>
    : state === "loading" ? <>Loading the graph {Math.round(stage.pct * 100)}%</>
    : state === "query" ? <><code>{last!.name}.cypher</code> {last!.rows.length} rows in {last!.ms.toFixed(0)} ms</>
    : <>Relate {info!.version}, {info!.records.toLocaleString()} first records</>;
  const key = state === "query" ? `q${last!.name}${last!.ms}` : state === "loading" ? "loading" : state;

  useLayoutEffect(() => {
    if (measure.current) setWidth(measure.current.offsetWidth);
  });

  return (
    <LazyMotion features={domAnimation} strict>
    <m.div className="island" data-state={state} role="group" aria-label="Relate, the graph engine in this tab"
      initial={false} animate={width ? { width } : undefined} transition={reduce ? { duration: 0 } : SHELL}>
      <span className="island-in island-measure" ref={measure} aria-hidden="true"><i className="island-dot" />{view}</span>
      <AnimatePresence mode="popLayout" initial={false}>
        <m.span className="island-in" key={key}
          initial={reduce ? false : { y: 10, filter: "blur(5px)" }}
          animate={{ y: 0, filter: "blur(0px)" }}
          exit={{ opacity: 0, transition: { duration: 0.08 } }}
          transition={CONTENT}>
          <i className="island-dot" />{view}
        </m.span>
      </AnimatePresence>
    </m.div>
    </LazyMotion>
  );
}
