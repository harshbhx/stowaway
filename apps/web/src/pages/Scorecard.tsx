import { Link } from "react-router-dom";
import { Note, Tally, Verdict } from "../components/ui";
import { fmt, useRobustness, useScorecard, type Robustness } from "../lib/data";

export function Scorecard() {
  const card = useScorecard();
  if (!card) return <div className="wrap" style={{ paddingTop: 48 }}><div className="skel" style={{ height: 300 }} /></div>;
  const years = Object.values(card.years);
  const max = Math.max(...years.map((y) => y.relate.p100));
  return (
    <div className="wrap stack gap-48" style={{ paddingTop: 48 }}>
      <section className="stack gap-16">
        <span className="label">Scorecard</span>
        <div className="row gap-24 wrap-row" style={{ alignItems: "center" }}>
          <h1 style={{ flex: "1 1 480px" }}>Would the graph have called the last arrivals?</h1>
          <Verdict result={card.verdict.result} />
        </div>
        <p className="muted" style={{ maxWidth: "48em", fontSize: 18 }}>
          The rules were committed before the test ran: <a href="https://github.com/harshbhx/stowaway/blob/main/docs/PREREG.md">docs/PREREG.md</a>, SHA-256 <span className="mono" style={{ fontSize: 13, wordBreak: "break-all" }}>{card.prereg.sha256}</span>. Pass means: in both 1990 and 2000, the graph's hits per 100 picks are at least 1.5 times the size rule's and 1.25 times the neighbour rule's.
        </p>
      </section>

      <section className="grid-2" style={{ marginTop: 0 }}>
        {card.verdict.checks.map((c) => (
          <div className="step" key={c.year}>
            <span className="n">Test year {c.year}</span>
            <Tally
              max={Math.max(c.graph, c.size, c.neighbour)}
              rows={[
                { label: "Route graph", value: c.graph, color: "var(--good)" },
                { label: "Neighbour rule", value: c.neighbour, color: "var(--warn)" },
                { label: "Size rule", value: c.size, color: "var(--muted)" },
              ]}
            />
            <p className="muted" style={{ fontSize: 14 }}>
              Hits per 100 picks. {fmt(c.vsSize, 2)}× the size rule (need 1.5) {c.passSize ? "✓" : "✗"} · {fmt(c.vsNeighbour, 2)}× the neighbour rule (need 1.25) {c.passNeighbour ? "✓" : "✗"}
            </p>
          </div>
        ))}
      </section>

      <section className="stack gap-16">
        <h2>Every capsule</h2>
        <p className="muted">Each capsule is the graph cut at the end of a year with nothing after it. Hits per 100 picks are averaged over the 30 places with the most records up to that year (chosen without looking ahead). "In Relate" is the Cypher watch list running on the sealed capsule file; the numpy twin is the same model in Python and must agree.</p>
        <div className="table-box">
          <table>
            <thead>
              <tr><th>Capsule</th><th>Role</th><th className="n">Arrivals</th><th className="n">Graph, in Relate</th><th className="n">Numpy twin</th><th className="n">Size rule</th><th className="n">Neighbour</th><th className="n">Chance</th><th className="n">Graph AUC</th><th className="n">Query ms</th><th className="n">Twin overlap</th></tr>
            </thead>
            <tbody>
              {years.map((y) => (
                <tr key={y.year}>
                  <td className="num">{y.year}</td><td>{y.role}</td><td className="n">{y.arrivals.toLocaleString()}</td>
                  <td className="n" style={{ color: "var(--good)", fontWeight: 600 }}>{fmt(y.relate.p100, 2)}</td><td className="n">{fmt(y.methods.graph.p100, 2)}</td>
                  <td className="n">{fmt(y.methods.size.p100, 2)}</td><td className="n">{fmt(y.methods.neighbour.p100, 2)}</td><td className="n">{fmt(y.chance_per_100, 2)}</td>
                  <td className="n">{fmt(y.methods.graph.auc, 3)}</td><td className="n">{y.relate.medianQueryMs.toFixed(0)}</td><td className="n">{(y.relate.parityTop100Overlap * 100).toFixed(0)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="panel pad stack gap-12">
          <span className="label">Graph hits per 100 picks, by capsule</span>
          <Tally max={max} rows={years.map((y) => ({ label: `${y.year} (${y.role})`, value: y.relate.p100, color: y.role === "test" ? "var(--good)" : "var(--muted)", dashed: y.role === "partial" }))} />
        </div>
      </section>

      <section className="stack gap-16">
        <h2>By species group</h2>
        <p className="muted">Within one group the gain is smaller. Part of the overall gain comes from routes learning which kinds of species each place tends to receive.</p>
        <div className="table-box">
          <table>
            <thead><tr><th>Capsule</th><th>Group</th><th className="n">Graph</th><th className="n">Size rule</th><th className="n">Neighbour</th><th className="n">Places</th></tr></thead>
            <tbody>
              {years.flatMap((y) =>
                Object.entries(y.byGroup).map(([g, r]) => (
                  <tr key={`${y.year}${g}`}>
                    <td className="num">{y.year}</td><td>{g}</td>
                    <td className="n">{r.graph == null ? "n/a" : fmt(r.graph, 2)}</td><td className="n">{r.size == null ? "n/a" : fmt(r.size, 2)}</td><td className="n">{r.neighbour == null ? "n/a" : fmt(r.neighbour, 2)}</td><td className="n">{r.places}</td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </div>
      </section>

      <StressTests />

      <section className="stack gap-12">
        <h2>Reading this honestly</h2>
        <Note tone="caution">Most picks still miss. A first record needs a species to arrive, establish, and be noticed and published; detection is uneven, and places that look harder record more.</Note>
        <Note tone="caution">2010 is partial: records after 2010 are thin in the data, so every method's arrivals are undercounted.</Note>
        <Note>The "possibly native" flag is a rule of thumb from the data. Species native to a place but recorded as foreign elsewhere in its world region (the rock dove in Britain) can still appear, for every method alike.</Note>
        <Note>Three route settings were carried over from a quick prototype that had seen all years; the parts tuned for this test were tuned on 1980 only. PREREG.md says exactly which, and the stress tests above re-run the test at 75 other settings.</Note>
        <Note tone="caution">17 of the 30 scored places are in Europe, where records are densest. In the two African places the graph loses to a simple rule. Treat a watch list for a thinly recorded place with more caution.</Note>
        <p className="muted">Data: {card.data.source}, {card.data.records.toLocaleString()} first records of {card.data.species.toLocaleString()} species in {card.data.places} places, <a href={`https://doi.org/${card.data.doi}`}>doi:{card.data.doi}</a>, {card.data.licence}. <Link to="/engine">See the engine</Link>.</p>
      </section>
    </div>
  );
}

function StressTests() {
  const r = useRobustness();
  if (!r) return null;
  const years = r.years.map(String);
  return (
    <section className="stack gap-24" aria-labelledby="stress">
      <div className="stack gap-8">
        <h2 id="stress">Stress tests</h2>
        <p className="muted" style={{ maxWidth: "52em" }}>
          Defined after the registered test, so these are exploratory. They ask what a sceptic would: does the pass hang on a lucky setting, how wide is the uncertainty, and would any set of routes do as well?
        </p>
      </div>

      <div className="grid-3">
        <div className="step">
          <span className="n">Other settings</span>
          <h3 className="num" style={{ fontSize: 34 }}>{r.sensitivity.passed} of {r.sensitivity.total}</h3>
          <p className="muted" style={{ fontSize: 14 }}>settings of the three carried-over knobs pass the registered rule. The worst still beats the size rule {fmt(Math.min(...years.map((y) => r.sensitivity.worst[y].vsSize)), 2)}× and the neighbour rule {fmt(Math.min(...years.map((y) => r.sensitivity.worst[y].vsNeighbour)), 2)}×.</p>
        </div>
        <div className="step">
          <span className="n">Shuffled routes</span>
          <h3 className="num" style={{ fontSize: 34 }}>{years.map((y) => fmt(r.placebo[y].placeboMean, 1)).join(" and ")}</h3>
          <p className="muted" style={{ fontSize: 14 }}>hits per 100 in {years.join(" and ")} when each route points from a random place ({r.placebo[years[0]].runs} shuffles), against {years.map((y) => fmt(r.placebo[y].real, 1)).join(" and ")} for the real routes. Which place connects to which is what carries the signal.</p>
        </div>
        <div className="step">
          <span className="n">Place by place</span>
          <h3 className="num" style={{ fontSize: 34 }}>{years.map((y) => `${r.uncertainty[y].signVsSize.wins}/${r.uncertainty[y].signVsSize.wins + r.uncertainty[y].signVsSize.losses + r.uncertainty[y].signVsSize.ties}`).join(" and ")}</h3>
          <p className="muted" style={{ fontSize: 14 }}>places where the graph beats the size rule in {years.join(" and ")}. It loses in {years.map((y) => r.uncertainty[y].signVsSize.losses).join(" and ")}.</p>
        </div>
      </div>

      <div className="grid-2" style={{ marginTop: 0 }}>
        {years.map((y) => <Intervals key={y} year={y} u={r.uncertainty[y]} />)}
      </div>

      <SettingsGrid r={r} />

      <div className="grid-2" style={{ marginTop: 0 }}>
        <div className="stack gap-8">
          <h3>What each part adds</h3>
          <div className="table-box">
            <table>
              <thead><tr><th>Variant</th>{years.map((y) => <th key={y} className="n">{y}</th>)}</tr></thead>
              <tbody>
                {Object.entries(r.ablations).map(([name, v], i) => (
                  <tr key={name}><td style={i === 0 ? { fontWeight: 600 } : undefined}>{name}</td>{years.map((y) => <td key={y} className="n">{fmt(v[y], 2)}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted" style={{ fontSize: 14 }}>Each part helps a little. Giving every kept route the same strength costs little, so most of the signal is in which routes exist.</p>
        </div>
        <div className="stack gap-8">
          <h3>More places than the registered 30</h3>
          <div className="table-box">
            <table>
              <thead><tr><th>Year</th><th className="n">Places</th><th className="n">Graph</th><th className="n">÷ size</th><th className="n">÷ neighbour</th></tr></thead>
              <tbody>
                {years.flatMap((y) => Object.entries(r.breadth[y]).map(([k, x]) => (
                  <tr key={y + k}><td className="num">{y}</td><td className="n">{x.places}{k === "30" ? " (registered)" : ""}</td><td className="n">{fmt(x.graph, 2)}</td><td className="n">{fmt(x.vsSize, 2)}</td><td className="n">{fmt(x.vsNeighbour, 2)}</td></tr>
                )))}
              </tbody>
            </table>
          </div>
          <p className="muted" style={{ fontSize: 14 }}>Scoring every place with enough arrivals lowers all hit rates and keeps both ratios above the bars (1.5 and 1.25).</p>
        </div>
      </div>
      <p className="muted" style={{ fontSize: 14 }}>
        Full tables, by continent and by list length: <a href="https://github.com/harshbhx/stowaway/blob/main/results/ROBUSTNESS.md">results/ROBUSTNESS.md</a>. Reproduce with <span className="mono">stowaway robustness</span> (seed {r.seed}).
      </p>
    </section>
  );
}

function Intervals({ year, u }: { year: string; u: Robustness["uncertainty"][string] }) {
  const max = Math.max(u.graph.ci[1], u.size.ci[1], u.neighbour.ci[1]) * 1.05;
  const rows: [string, typeof u.graph, string][] = [["Route graph", u.graph, "var(--good)"], ["Neighbour rule", u.neighbour, "var(--warn)"], ["Size rule", u.size, "var(--muted)"]];
  return (
    <div className="step">
      <span className="n">{year}: hits per 100, with 95% intervals</span>
      <div className="ci" role="img" aria-label={rows.map(([l, v]) => `${l} ${fmt(v.mean, 2)}, interval ${fmt(v.ci[0], 2)} to ${fmt(v.ci[1], 2)}`).join("; ")}>
        {rows.map(([label, v, color]) => (
          <div className="ci-row" key={label}>
            <span>{label}</span>
            <span className="ci-track">
              <i className="ci-range" style={{ left: `${(v.ci[0] / max) * 100}%`, width: `${((v.ci[1] - v.ci[0]) / max) * 100}%`, background: color }} />
              <i className="ci-dot" style={{ left: `${(v.mean / max) * 100}%`, background: color }} />
            </span>
            <span className="num" style={{ textAlign: "right" }}>{fmt(v.mean, 2)}</span>
          </div>
        ))}
      </div>
      <p className="muted" style={{ fontSize: 14 }}>
        Graph ÷ size rule {fmt(u.vsSize.mean, 2)} ({fmt(u.vsSize.ci[0], 2)} to {fmt(u.vsSize.ci[1], 2)}) · graph ÷ neighbour rule {fmt(u.vsNeighbour.mean, 2)} ({fmt(u.vsNeighbour.ci[0], 2)} to {fmt(u.vsNeighbour.ci[1], 2)}). From {(10000).toLocaleString()} resamples of the 30 places.
      </p>
    </div>
  );
}

function SettingsGrid({ r }: { r: Robustness }) {
  const g = r.sensitivity.grid;
  const years = r.years.map(String);
  const worst = (c: Robustness["sensitivity"]["cells"][number]) => Math.min(...years.map((y) => Math.min(c.years[y].vsSize / 1.5, c.years[y].vsNeighbour / 1.25)));
  return (
    <div className="stack gap-8">
      <h3>The registered rule at {r.sensitivity.total} other settings</h3>
      <p className="muted" style={{ fontSize: 14 }}>Each cell is one setting. The number is its margin over the bar in its weakest year and baseline: 1.00 would be a bare pass. The outlined cell is the registered setting.</p>
      <div className="grid-3" style={{ marginTop: 0 }}>
        {g.RECENT_YEARS.map((ry) => (
          <div key={ry} className="table-box">
            <table className="heat">
              <caption>Recency window {ry} years</caption>
              <thead><tr><th scope="col">Smoothing ↓ · old weight →</th>{g.OLD_WEIGHT.map((o) => <th key={o} scope="col" className="n">{o}</th>)}</tr></thead>
              <tbody>
                {g.SHRINK.map((sh) => (
                  <tr key={sh}>
                    <th scope="row" className="n">{sh}</th>
                    {g.OLD_WEIGHT.map((o) => {
                      const c = r.sensitivity.cells.find((x) => x.SHRINK === sh && x.OLD_WEIGHT === o && x.RECENT_YEARS === ry)!;
                      const m = worst(c);
                      const reg = sh === 20 && o === 0.3 && ry === 20;
                      return <td key={o} className={`n ${c.pass ? "ok" : "bad"}${reg ? " reg" : ""}`} style={{ ["--heat" as string]: Math.min(1, Math.max(0, (m - 1) / 0.8)) }}>{fmt(m, 2)}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>
    </div>
  );
}
