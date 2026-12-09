// The scorecard: the registered test, every capsule, the stress tests run after it, and the sealed forecast.
import { Card } from "@astryxdesign/core/Card";
import { Code } from "@astryxdesign/core/Code";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Table } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { Decrypt } from "../fx/Decrypt";
import { fmt, longDate, useForecastSeal, useRobustness, useScorecard, type Robustness } from "../lib/data";
import { A, Check, Hash, Intervals, NextSteps, Note, PageHead, SectionHead, Tally, Verdict } from "../ui/kit";
import { Check as CheckIcon, Lock, Pin } from "../ui/icons";
import { Button } from "@astryxdesign/core/Button";
import { REPO } from "../ui/Shell";
import { LiveCard } from "../ui/LiveCard";
import { Stat } from "../ui/Stats";
const end = "end" as const;
const stack = (gap: number) => ({ display: "grid", gap }) as const;

export function Scorecard() {
  const card = useScorecard();
  if (!card) return <div className="wrap" style={{ paddingBlock: 48 }}><Skeleton height={320} /></div>;
  const years = Object.values(card.years);
  // the registered test's years, their ten-year windows and how many places each scored, from scorecard.json
  const tested = card.verdict.checks.map((c) => card.years[String(c.year)]).filter(Boolean);
  const and = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
  return (
    <>
      <PageHead
        kind={{ icon: CheckIcon, label: "Check it" }}
        title="The scorecard"
        end={
          <>
            <Button label="See a list from 2000, checked" href="/watch?place=80&year=2000&group=insects&reveal=1" />
            <Button variant="ghost" label="Open the engine room" href="/engine" />
          </>
        }
        context={[
          { label: <Verdict result={card.verdict.result} /> },
          tested.length > 0 && { icon: "calendar", label: `Lists cut at the end of ${and(tested.map((y) => String(y.year)))}, graded on ${and(tested.map((y) => `${y.window[0]} to ${y.window[1]}`))}` },
          tested.length > 0 && { icon: Pin, label: `${tested[0].places.length} places scored each year` },
          { icon: Lock, label: "Rules committed before the test ran" },
        ]}
      >
        Would the graph have called the last arrivals? The rules were committed before the test ran: <A href={`${REPO}/blob/main/docs/PREREG.md`}>docs/PREREG.md</A>. Pass means: in both 1990 and 2000, the graph's hits per 100 picks are at least 1.5 times the size rule's and 1.25 times the neighbour rule's.
      </PageHead>
      <div className="wrap page">
        <section aria-label="The registered test" style={stack(20)}>
          <Grid columns={{ minWidth: 340, max: 2 }} gap={4}>
            {card.verdict.checks.map((c) => (
              <Card key={c.year}><VStack gap={4}>
                <Heading level={2}>Lists made with records up to {c.year}</Heading>
                <Tally
                  decimals={2}
                  rows={[
                    { label: "Route graph", value: c.graph, series: "graph" },
                    { label: "Neighbour rule", value: c.neighbour, series: "neighbour" },
                    { label: "Size rule", value: c.size, series: "size" },
                  ]}
                />
                <VStack gap={1}>
                  <Check ok={c.passSize}>{fmt(c.vsSize, 2)} times the size rule, needed 1.5</Check>
                  <Check ok={c.passNeighbour}>{fmt(c.vsNeighbour, 2)} times the neighbour rule, needed 1.25</Check>
                </VStack>
              </VStack></Card>
            ))}
          </Grid>
          <Text as="p" type="supporting">Each square is one species per hundred at the top of a watch list that was first recorded in that place within the next ten years. The registered rules are fixed by this hash of PREREG.md:</Text>
          <Hash title="SHA-256 of docs/PREREG.md" value={card.prereg.sha256} />
        </section>

        <section aria-labelledby="capsules" style={stack(20)}>
          <SectionHead id="capsules" title="Every capsule">
            Each capsule is the graph cut at the end of a year with nothing after it. Hits per 100 picks are averaged over the 30 places with the most records up to that year (chosen without looking ahead). "In Relate" is the Cypher watch list running on the sealed capsule file; the numpy twin is the same model in Python and must agree.
          </SectionHead>
          <div className="scroll-x" tabIndex={0}>
            <div style={{ minWidth: 1040 }}>
              <Table
                idKey="year"
                density="compact"
                data={years.map((y) => ({
                  year: String(y.year), role: y.role, arrivals: y.arrivals.toLocaleString(), relate: fmt(y.relate.p100, 2), twin: fmt(y.methods.graph.p100, 2),
                  size: fmt(y.methods.size.p100, 2), neighbour: fmt(y.methods.neighbour.p100, 2), chance: fmt(y.chance_per_100, 2), auc: fmt(y.methods.graph.auc, 3),
                  ms: y.relate.medianQueryMs.toFixed(0), overlap: `${(y.relate.parityTop100Overlap * 100).toFixed(0)}%`,
                }))}
                columns={[
                  { key: "year", header: "Capsule" }, { key: "role", header: "Role" }, { key: "arrivals", header: "Arrivals", align: end },
                  { key: "relate", header: "Graph, in Relate", align: end, renderCell: (r) => <b>{r.relate}</b> },
                  { key: "twin", header: "Numpy twin", align: end }, { key: "size", header: "Size rule", align: end }, { key: "neighbour", header: "Neighbour", align: end },
                  { key: "chance", header: "Chance", align: end }, { key: "auc", header: "Graph AUC", align: end }, { key: "ms", header: "Query ms", align: end }, { key: "overlap", header: "Twin overlap", align: end },
                ]}
              />
            </div>
          </div>
          <Card><VStack gap={3}>
            <Heading level={3}>Graph hits per 100 picks, capsule by capsule</Heading>
            <Tally decimals={2} rows={years.map((y) => ({ label: `${y.year} (${y.role})`, value: y.relate.p100, series: y.role === "test" ? "graph" : y.role === "partial" ? "partial" : "size" }))} />
            <div className="legend"><span className="chip fill-graph">test years</span><span className="chip fill-size">tuning year and partial capsule</span></div>
          </VStack></Card>
        </section>

        <section aria-labelledby="groups" style={stack(20)}>
          <SectionHead id="groups" title="By species group">
            Within one group the gain is smaller. Part of the overall gain comes from routes learning which kinds of species each place tends to receive.
          </SectionHead>
          <div className="scroll-x" tabIndex={0}>
            <div style={{ minWidth: 600 }}>
              <Table
                idKey="key"
                density="compact"
                data={years.flatMap((y) => Object.entries(y.byGroup).map(([g, r]) => ({
                  key: `${y.year}${g}`, year: String(y.year), group: g, graph: r.graph == null ? "n/a" : fmt(r.graph, 2), size: r.size == null ? "n/a" : fmt(r.size, 2),
                  neighbour: r.neighbour == null ? "n/a" : fmt(r.neighbour, 2), places: String(r.places),
                })))}
                columns={[
                  { key: "year", header: "Capsule" }, { key: "group", header: "Group" }, { key: "graph", header: "Graph", align: end },
                  { key: "size", header: "Size rule", align: end }, { key: "neighbour", header: "Neighbour", align: end }, { key: "places", header: "Places", align: end },
                ]}
              />
            </div>
          </div>
        </section>

        <StressTests />

        <Sealed />

        <section aria-label="Early signals since sealing">
          <LiveCard />
        </section>

        <section aria-labelledby="honest" style={stack(12)}>
          <SectionHead id="honest" title="Reading this honestly" />
          <Note tone="caution" title="Most picks still miss">A first record needs a species to arrive, establish, and be noticed and published; detection is uneven, and places that look harder record more.</Note>
          <Note tone="caution" title="Mostly a European result">17 of the 30 scored places are in Europe, where records are densest. In the two African places the graph loses to a simple rule. Treat a watch list for a thinly recorded place with more caution.</Note>
          <Note tone="caution" title="2010 is partial">Records after 2010 are thin in the data, so every method's arrivals are undercounted.</Note>
          <Note title="The native flag is a rule of thumb">Species native to a place but recorded as foreign elsewhere in its world region (the rock dove in Britain) can still appear, for every method alike. Today's lists are also checked against GBIF.</Note>
          <Note title="Three settings came from a prototype">It had seen all years; the parts tuned for this test were tuned on 1980 only. PREREG.md says exactly which, and the stress tests re-run the test at 75 other settings.</Note>
          <Text as="p" type="supporting">
            Data: {card.data.source}, {card.data.records.toLocaleString()} first records of {card.data.species.toLocaleString()} species in {card.data.places} places, <A href={`https://doi.org/${card.data.doi}`}>doi:{card.data.doi}</A>, {card.data.licence}. <A href="/engine">See the engine</A>.
          </Text>
        </section>

        <NextSteps
          title="See it on a real list"
          actions={
            <>
              <Button variant="primary" size="lg" label="Open Spain's list from 2000, checked" href="/watch?place=80&year=2000&group=insects&reveal=1" />
              <Button size="lg" label="Your country's list" href="/dashboard" />
              <Button size="lg" variant="ghost" label="Re-run the test yourself" href="/judges" />
            </>
          }
        >
          Every number here comes from lists like this one: made with records up to 2000, then marked with what arrived by 2010.
        </NextSteps>
      </div>
    </>
  );
}

function StressTests() {
  const r = useRobustness();
  if (!r) return null;
  const years = r.years.map(String);
  const both = (f: (y: string) => string) => years.map(f).join(" and ");
  return (
    <section aria-labelledby="stress" style={stack(28)}>
      <SectionHead id="stress" title="Stress tests, run after the registered test">
        These are exploratory: they were defined after the registered test. They ask what a sceptic would: does the pass hang on a lucky setting, how wide is the uncertainty, and would any set of routes do as well?
      </SectionHead>
      <Grid columns={{ minWidth: 260, max: 3 }} gap={4}>
        <VStack gap={2}>
          <Stat good value={`${r.sensitivity.passed} of ${r.sensitivity.total}`} label="other settings pass" />
          <Text as="p" type="supporting">Every setting of the three carried-over knobs passes the registered rule. The worst still beats the size rule {fmt(Math.min(...years.map((y) => r.sensitivity.worst[y].vsSize)), 2)} times and the neighbour rule {fmt(Math.min(...years.map((y) => r.sensitivity.worst[y].vsNeighbour)), 2)} times.</Text>
        </VStack>
        <VStack gap={2}>
          <Stat value={both((y) => fmt(r.placebo[y].placeboMean, 1))} label="hits per 100 with shuffled routes" />
          <Text as="p" type="supporting">When each route points from a random place ({r.placebo[years[0]].runs} shuffles), hits fall to {both((y) => fmt(r.placebo[y].placeboMean, 1))} in {years.join(" and ")}, against {both((y) => fmt(r.placebo[y].real, 1))} for the real routes.</Text>
        </VStack>
        <VStack gap={2}>
          <Stat value={both((y) => `${r.uncertainty[y].signVsSize.wins}/${r.uncertainty[y].signVsSize.wins + r.uncertainty[y].signVsSize.losses + r.uncertainty[y].signVsSize.ties}`)} label="places where the graph wins" />
          <Text as="p" type="supporting">Places where the graph beats the size rule in {years.join(" and ")}. It loses in {both((y) => String(r.uncertainty[y].signVsSize.losses))}.</Text>
        </VStack>
      </Grid>

      <Grid columns={{ minWidth: 340, max: 2 }} gap={4}>
        {years.map((y) => {
          const u = r.uncertainty[y];
          return (
            <Card key={y}><VStack gap={3}>
              <Heading level={3}>{y}: hits per 100, with 95% intervals</Heading>
              <Intervals rows={[
                { label: "Route graph", mean: u.graph.mean, lo: u.graph.ci[0], hi: u.graph.ci[1], series: "graph" },
                { label: "Neighbour rule", mean: u.neighbour.mean, lo: u.neighbour.ci[0], hi: u.neighbour.ci[1], series: "neighbour" },
                { label: "Size rule", mean: u.size.mean, lo: u.size.ci[0], hi: u.size.ci[1], series: "size" },
              ]} />
              <Text as="p" type="supporting" hasTabularNumbers>
                Graph over size rule: {fmt(u.vsSize.mean, 2)} ({fmt(u.vsSize.ci[0], 2)} to {fmt(u.vsSize.ci[1], 2)}). Graph over neighbour rule: {fmt(u.vsNeighbour.mean, 2)} ({fmt(u.vsNeighbour.ci[0], 2)} to {fmt(u.vsNeighbour.ci[1], 2)}). From 10,000 resamples of the 30 places.
              </Text>
            </VStack></Card>
          );
        })}
      </Grid>

      <SettingsGrid r={r} />

      <Grid columns={{ minWidth: 340, max: 2 }} gap={4}>
        <VStack gap={2}>
          <Heading level={3}>What each part adds</Heading>
          <Table
            idKey="name"
            density="compact"
            data={Object.entries(r.ablations).map(([name, v]) => ({ name, ...Object.fromEntries(years.map((y) => [y, fmt(v[y], 2)])) }))}
            columns={[{ key: "name", header: "Variant" }, ...years.map((y) => ({ key: y, header: y, align: end }))]}
          />
          <Text as="p" type="supporting">Each part helps a little. Giving every kept route the same strength costs little, so most of the signal is in which routes exist.</Text>
        </VStack>
        <VStack gap={2}>
          <Heading level={3}>More places than the registered 30</Heading>
          <Table
            idKey="key"
            density="compact"
            data={years.flatMap((y) => Object.entries(r.breadth[y]).map(([k, x]) => ({ key: y + k, year: y, places: `${x.places}${k === "30" ? " (registered)" : ""}`, graph: fmt(x.graph, 2), vsSize: fmt(x.vsSize, 2), vsNeighbour: fmt(x.vsNeighbour, 2) })))}
            columns={[{ key: "year", header: "Year" }, { key: "places", header: "Places", align: end }, { key: "graph", header: "Graph", align: end }, { key: "vsSize", header: "Over size", align: end }, { key: "vsNeighbour", header: "Over neighbour", align: end }]}
          />
          <Text as="p" type="supporting">Scoring every place with enough arrivals lowers all hit rates and keeps both ratios above the bars (1.5 and 1.25).</Text>
        </VStack>
      </Grid>
      <Text as="p" type="supporting">
        Full tables, by continent and by list length: <A href={`${REPO}/blob/main/results/ROBUSTNESS.md`}>results/ROBUSTNESS.md</A>. Reproduce with <Code>stowaway robustness</Code> (seed {r.seed}).
      </Text>
    </section>
  );
}

function SettingsGrid({ r }: { r: Robustness }) {
  const g = r.sensitivity.grid;
  const years = r.years.map(String);
  const worst = (c: Robustness["sensitivity"]["cells"][number]) => Math.min(...years.map((y) => Math.min(c.years[y].vsSize / 1.5, c.years[y].vsNeighbour / 1.25)));
  return (
    <VStack gap={2}>
      <Heading level={3}>The registered rule at {r.sensitivity.total} other settings</Heading>
      <Text as="p" type="supporting">Each cell is one setting. The number is its margin over the bar in its weakest year and baseline: 1.00 would be a bare pass. The outlined cell is the registered setting.</Text>
      <Grid columns={{ minWidth: 300, max: 3 }} gap={4}>
        {g.RECENT_YEARS.map((ry) => (
          <div key={ry} className="scroll-x" tabIndex={0}>
            <table className="heat">
              <caption>Recency window {ry} years</caption>
              <thead><tr><th scope="col">smoothing (rows), old weight (columns)</th>{g.OLD_WEIGHT.map((o) => <th key={o} scope="col">{o}</th>)}</tr></thead>
              <tbody>
                {g.SHRINK.map((sh) => (
                  <tr key={sh}>
                    <th scope="row">{sh}</th>
                    {g.OLD_WEIGHT.map((o) => {
                      const c = r.sensitivity.cells.find((x) => x.SHRINK === sh && x.OLD_WEIGHT === o && x.RECENT_YEARS === ry)!;
                      const m = worst(c);
                      const reg = sh === 20 && o === 0.3 && ry === 20;
                      return <td key={o} className={`${c.pass ? "ok" : "bad"}${reg ? " reg" : ""}`} style={{ ["--heat" as string]: Math.min(1, Math.max(0, (m - 1) / 0.8)) }}>{fmt(m, 2)}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </Grid>
    </VStack>
  );
}

function Sealed() {
  const seal = useForecastSeal();
  if (!seal) return null;
  return (
    <section aria-labelledby="sealed" style={stack(20)}>
      <SectionHead id="sealed" title={`Sealed forecasts for ${seal.window[0]} to ${seal.window[1]}`}>
        A back-test looks backwards. On {longDate(seal.sealedOn)} we committed {seal.lists.toLocaleString()} of Today's lists ({seal.picks.toLocaleString()} picks across {seal.places} places) with their hash, so nobody, including us, can adjust them once the records come in.
      </SectionHead>
      <Card><VStack gap={3}>
        <Heading level={3}>SHA-256 of results/forecasts-2023.json</Heading>
        <div className="seal"><Decrypt text={seal.sha256} /></div>
        <Text as="p" type="supporting">
          Grade it with a later release of FirstRecords: a pick is a hit if the species has a first record in that place dated {seal.window[0]} to {seal.window[1]}. Records take years to be published, so that is a job for the mid-2030s. <A href={`${REPO}/blob/main/results/FORECASTS.md`}>How to check and grade it</A>.
        </Text>
      </VStack></Card>
    </section>
  );
}
