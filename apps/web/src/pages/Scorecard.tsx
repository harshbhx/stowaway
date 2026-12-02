import { Link } from "react-router-dom";
import { Note, Tally, Verdict } from "../components/ui";
import { fmt, useScorecard } from "../lib/data";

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

      <section className="stack gap-12">
        <h2>Reading this honestly</h2>
        <Note tone="caution">Most picks still miss. A first record needs a species to arrive, establish, and be noticed and published; detection is uneven, and places that look harder record more.</Note>
        <Note tone="caution">2010 is partial: records after 2010 are thin in the data, so every method's arrivals are undercounted.</Note>
        <Note>The "possibly native" flag is a rule of thumb from the data. Species native to a place but recorded as foreign elsewhere in its world region (the rock dove in Britain) can still appear, for every method alike.</Note>
        <Note>The settings for routes were partly carried over from a quick prototype that had seen all years; the parts tuned for this test were tuned on 1980 only. PREREG.md says exactly which.</Note>
        <p className="muted">Data: {card.data.source}, {card.data.records.toLocaleString()} first records of {card.data.species.toLocaleString()} species in {card.data.places} places, <a href={`https://doi.org/${card.data.doi}`}>doi:{card.data.doi}</a>, {card.data.licence}. <Link to="/engine">See the engine</Link>.</p>
      </section>
    </div>
  );
}
