// The hook: the proof as one story, told early on the start page. Spain's insect list as the graph made it with the
// records up to the end of 2000 (the sealed 2000 capsule), then the ten years after. A board stays in view while four
// short passages scroll past it, and each passage changes what the board shows. Every name, rank and year on the board
// is a row Relate returned in this tab (queries/watchlist.cypher and queries/reveal.cypher, as on the judges' page).
// With reduced motion, or without IntersectionObserver, it is one still picture of the whole story.
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { List, ListItem } from "@astryxdesign/core/List";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { useAnswer, useEngine } from "../../engine/client";
import { spainStory } from "../../lib/views";
import { Compare, Outcome, SpeciesName, fromLine } from "../app/SpeciesList";
import { A } from "../kit";

const SPAIN = 80;
/** the pre-registered test's cut and the last year it was graded on (docs/PREREG.md) */
const CUT = 2000;
const BY = 2010;
const SHOW = 5;
const LIST = `/watch?place=${SPAIN}&year=${CUT}&group=insects`;

/** Spain's insect list from the 2000 capsule and what was recorded by 2010: computed ahead of time with the same
 *  queries (public/precomputed/story.json), so it never waits on the tab's graph; asked live only if that file is
 *  missing. */
function useCase() {
  const { info, stage } = useEngine();
  // kept for the visit (lib/views.ts): back on the start page, the story is drawn at once
  const a = useAnswer("spain", () => spainStory.get(SHOW), () => spainStory.peek(SHOW));
  return { info, stage, rows: a.data?.rows ?? null, arrived: a.data?.arrived ?? null, ms: a.data?.ms ?? 0, precomputed: !!a.data?.precomputed };
}

/** Which passage is in view. Still (the last one, the whole story) with reduced motion or without an observer. */
function useStep(count: number) {
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  const [step, setStep] = useState(0);
  const [still, setStill] = useState(false);
  useEffect(() => {
    if (typeof IntersectionObserver !== "function" || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setStill(true);
      return;
    }
    // a passage's words take over when they cross a thin band: the middle of the screen beside the board on a
    // desktop, just under the pinned board on a phone, so the words being shown are always in view
    const narrow = matchMedia("(max-width: 959px)").matches;
    const io = new IntersectionObserver(
      (seen) => {
        for (const s of seen) if (s.isIntersecting) setStep(Number((s.target as HTMLElement).dataset.step));
      },
      { rootMargin: narrow ? "-60% 0px -36% 0px" : "-46% 0px -50% 0px" },
    );
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);
  return { refs, step: still ? count - 1 : step, still };
}

/** A year that counts up to its target one year at a time, like a clock: 2000, 2001, ... 2004. */
function useYear(target: number, still: boolean) {
  const [year, setYear] = useState(target);
  useEffect(() => {
    if (still || year === target) {
      setYear(target);
      return;
    }
    const t = setTimeout(() => setYear((y) => y + Math.sign(target - y)), 150);
    return () => clearTimeout(t);
  }, [target, year, still]);
  return year;
}

/** "The other 3 were not, and they stay on the board." */
const missLine = (n: number) =>
  n === 0 ? "" : `The other ${n} ${n === 1 ? "was" : "were"} not, and ${n === 1 ? "it stays" : "they stay"} on the board.`;

export function CaseStory({ places }: { /** how many places the full test graded, from the scorecard */ places?: number }) {
  const { info, stage, rows, arrived, ms, precomputed } = useCase();
  const [late, setLate] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setLate(true), 1500);
    return () => clearTimeout(t);
  }, []);
  const first = rows?.[0] ?? null;
  const name = first ? first.common ?? first.name : "Asian tiger mosquito";
  const firstYear = first && arrived ? arrived.get(first.id) ?? null : null;
  const hits = rows && arrived ? rows.filter((r) => arrived.has(r.id)).length : null;
  const others = rows && arrived ? rows.slice(1).filter((r) => arrived.has(r.id)) : null;
  const also = others?.map((r) => `${r.common ?? r.name} (${arrived!.get(r.id)})`) ?? [];
  const alsoLine = also.length < 2 ? also.join("") : `${also.slice(0, -1).join(", ")} and ${also[also.length - 1]}`;

  const next = places ? `The next part counts all ${places} places in the test.` : "The next part counts every place in the test.";
  const passages: { title: string; body: string }[] = [
    {
      title: `The graph knows nothing after ${CUT}`,
      body: `A sealed copy holds only the records up to the end of ${CUT}. We ask it the same question this site asks for your country: which insects are most likely to be recorded in Spain next?`,
    },
    {
      title: first ? `It puts the ${name} first` : "It ranks five insects",
      body: first
        ? `It was already in ${fromLine(first)}: places with strong routes into Spain. That is the whole reason it ranks first.`
        : "Each one ranks high because it was already living in places with strong routes into Spain.",
    },
    {
      title: firstYear ? `Spain recorded it in ${firstYear}` : "Then the next ten years are opened",
      body: firstYear
        ? `Its first record in Spain came ${firstYear - CUT} years after the list was made. Nothing after ${CUT} went into the list.`
        : `Nothing after ${CUT} went into the list. Only then do we look at what Spain recorded.`,
    },
    {
      title: hits != null && rows ? `${hits} of the ${rows.length} were recorded by ${BY}` : `What was recorded by ${BY}`,
      body:
        others && rows
          ? `${others.length ? `${alsoLine} arrived too. ` : ""}${missLine(rows.length - 1 - others.length)} Most names on any list miss, and one story could be luck. ${next}`
          : `The misses stay on the board. Most names on any list miss, and one story could be luck. ${next}`,
    },
  ];
  const { refs, step, still } = useStep(passages.length);
  const year = useYear(step >= 2 && firstYear ? firstYear : CUT, still);
  const span = BY - CUT;
  const at = (y: number) => ({ "--x": (y - CUT) / span }) as CSSProperties;
  const fill = step >= 3 ? 1 : step >= 2 && firstYear ? (firstYear - CUT) / span : 0;
  const max = first?.score ?? 1;

  return (
    <section className="lstory" id="story" aria-labelledby="story-h" data-step={step} data-still={still || undefined}>
      <div className="lstory-head">
        <Heading level={2} type="display-2" id="story-h">Could it have seen the tiger mosquito coming?</Heading>
        <div className="lede">
          <Text type="large" color="secondary" weight="normal">A test anyone can replay: the graph as it stood at the end of {CUT}, and Spain's records from the ten years after.</Text>
        </div>
      </div>
      <div className="lstory-grid">
        <div className="lstory-steps">
          {passages.map((p, i) => (
            <div key={i} className="lstory-step" data-on={step === i || undefined}>
              <div className="lstory-text" data-step={i} ref={(el) => { refs.current[i] = el; }}>
                <Heading level={3} type="display-3">{p.title}</Heading>
                <Text type="large" color="secondary" weight="normal">{p.body}</Text>
              </div>
            </div>
          ))}
        </div>
        <div className="lstory-pin">
          <figure className="case" aria-labelledby="case-h">
            <div className="case-head">
              <VStack gap={0.5}>
                <Text as="h3" type="label" weight="semibold" id="case-h">Spain's insect list, made in {CUT}</Text>
                <span className="case-sub"><Text type="supporting">{first ? `The ${rows!.length} insects ranked highest, then what Spain recorded by ${BY}` : !late ? "\u00a0" : info ? "Asking the graph" : stage.label}</Text></span>
              </VStack>
              <span className="case-open"><Button size="sm" label="Open this list" href={LIST} /></span>
            </div>
            <div className="case-clock" aria-hidden="true">
              <span className="case-cap">{step >= 2 && firstYear ? `Spain's first ${name}` : "Records it can see: up to the end of"}</span>
              <span className={`case-year${step >= 2 && firstYear ? " is-out" : ""}`}>{year}</span>
              <span className="case-track">
                <span className="case-fill" style={{ "--to": fill } as CSSProperties} />
                {Array.from({ length: span + 1 }, (_, i) => <i key={i} className="case-tick" style={at(CUT + i)} />)}
                {rows && arrived && rows.map((r, i) => arrived.has(r.id) && <b key={r.id} className={`case-dot${i === 0 ? " is-first" : ""}`} style={at(arrived.get(r.id)!)} />)}
                <span className="case-y0">{CUT}</span>
                <span className="case-y1">{BY}</span>
              </span>
            </div>
            <div className="case-list" aria-live="polite">
              {!rows || !arrived ? (
                // the story made ahead of time arrives within a moment: until then a still space of the list's
                // height; placeholders only if it is late (no file, so the tab's graph is asked)
                late ? <VStack gap={2}>{Array.from({ length: SHOW }, (_, i) => <Skeleton key={i} height={44} index={i} />)}</VStack> : <div className="case-wait" style={{ height: SHOW * 52 }} />
              ) : (
                <List hasDividers density="compact" edge="flush">
                  {rows.map((r, i) => (
                    <ListItem
                      key={r.id}
                      itemKey={r.id}
                      align="first-line"
                      startContent={<span className={i === 0 ? "rank top" : "rank"}>{i + 1}</span>}
                      label={<SpeciesName name={r.name} common={r.common} />}
                      description={
                        <VStack gap={0.5}>
                          {r.common && <span className="case-sci"><Text type="supporting"><i>{r.name}</i></Text></span>}
                          {i === 0 && r.via.length > 0 && <span className="case-from"><Text type="supporting" color="primary">Already in {fromLine(r, 2)}</Text></span>}
                        </VStack>
                      }
                      endContent={
                        <span className="case-end">
                          <Compare score={r.score} max={max} rank={i + 1} />
                          <Outcome year={arrived.get(r.id) ?? null} by={BY} />
                        </span>
                      }
                    />
                  ))}
                </List>
              )}
            </div>
            {rows && (
              <figcaption className="case-foot">
                <Text type="supporting">{precomputed ? <>Computed by Relate with <code>watchlist.cypher</code> and <code>reveal.cypher</code>, the queries this tab runs on its own copy of the graph.</> : <>Asked of Relate in this tab: <code>watchlist.cypher</code> and <code>reveal.cypher</code>, {ms.toFixed(0)} ms.</>}<span className="case-open-link"> <A href={LIST}>Open this list</A></span></Text>
              </figcaption>
            )}
          </figure>
        </div>
      </div>
    </section>
  );
}
