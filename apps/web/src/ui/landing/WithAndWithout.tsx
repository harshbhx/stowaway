// The proof, counted: the graph against no graph. Given only the records up to the end of 1990 or 2000, lists that
// follow the routes learned in the Relate graph named more of the species that really arrived in the next ten years
// than lists made without those routes: two simple rules that use no graph, and the same graph with every route
// pointed from a random place (200 shuffles). Counted in squares, "about 6 in 100", as a newcomer reads best
// (DESIGN.md section 8). Every number comes from scorecard.json and robustness.json, which `stowaway verify` checks.
import { useState } from "react";
import { HStack } from "@astryxdesign/core/HStack";
import { Heading } from "@astryxdesign/core/Heading";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { useRobustness, type Scorecard } from "../../lib/data";
import { A, SiteHead, Verdict } from "../kit";
import { PerHundred, fmt } from "../PerHundred";

export function WithAndWithout({ card }: { card: Scorecard | null }) {
  const rob = useRobustness();
  const years = card ? card.verdict.checks.map((c) => String(c.year)) : [];
  const [year, setYear] = useState("2000");
  const y = card?.years[year];
  const shuffled = rob?.placebo?.[year];
  const graph = y?.relate.p100;
  const without = y ? [y.methods.size.p100, y.methods.neighbour.p100, ...(shuffled ? [shuffled.placeboMean] : [])] : [];
  const lo = without.length ? fmt(Math.min(...without)) : null;
  const hi = without.length ? fmt(Math.max(...without)) : null;

  return (
    <section className="lproof" id="proof" aria-labelledby="proof-h">
      <SiteHead split id="proof-h" title="With the graph, and without it">
        {y && graph != null
          ? <>Given only the records up to {y.year}, lists that follow the routes in the graph named about {fmt(graph)} of the species that arrived in every 100 they named. Without those routes, about {lo === hi ? lo : `${lo} to ${hi}`}. Same {y.places.length} places, same ten years.</>
          : <>Given only the records up to a cut year, lists that follow the routes in the graph named more of the species that later arrived than the same lists without them.</>}
      </SiteHead>

      <div className="vs">
        <div className="vs-years">
          <Text type="label" id="vs-year">Records cut at the end of</Text>
          {years.length > 1 && (
            <SegmentedControl label="Records cut at the end of" value={year} onChange={(v) => v && setYear(v)} size="sm">
              {years.map((v) => <SegmentedControlItem key={v} value={v} label={v} />)}
            </SegmentedControl>
          )}
        </div>
        {y && graph != null ? (
          <>
            <div className="vs-with">
              <Heading level={3}>With the graph</Heading>
              <PerHundred value={graph} label="Following its routes" caption="STOWAWAY's lists, from routes the Relate graph learned" />
            </div>
            <div className="vs-without">
              <Heading level={3}>Without it</Heading>
              <div className="vs-rules">
                {shuffled && <PerHundred value={shuffled.placeboMean} tone="quiet" label="Shuffled routes" caption={`The same graph, each route pointed from a random place: the average of ${shuffled.runs} tries`} />}
                <PerHundred value={y.methods.neighbour.p100} tone="quiet" label="Neighbour rule" caption="Species already in the places next door" />
                <PerHundred value={y.methods.size.p100} tone="quiet" label="Size rule" caption="Species found in the most places" />
              </div>
            </div>
          </>
        ) : (
          <div className="vs-wait" aria-hidden="true" />
        )}
      </div>

      <VStack gap={2}>
        {card && <HStack gap={3} vAlign="center" wrap="wrap"><Verdict result={card.verdict.result} /><Text type="supporting">We wrote this test down before running it, and it {card.verdict.result === "PASS" ? "passed" : "did not pass"} in both years.</Text></HStack>}
        {y && graph != null && (
          <Text type="supporting">
            Most names still miss: about {fmt(100 - graph)} in every 100. Picking at random finds about {fmt(y.chance_per_100)}.{shuffled ? ` The best of the ${shuffled.runs} shuffles found about ${fmt(shuffled.placeboMax)}.` : ""} <A href="/scorecard">The scorecard</A> has every number and the stress tests.
          </Text>
        )}
      </VStack>
    </section>
  );
}
