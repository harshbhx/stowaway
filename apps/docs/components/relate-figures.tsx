// One figure per idea on "How it uses Relate". Graph patterns are drawn as property graphs (GraphFigure); the
// transaction and the capsules are timelines in HTML, so they reflow on a phone. Static, no script.
import { GraphFigure } from './graph-figure';
import { shown } from './facts';

export function RouteLearning() {
  return (
    <GraphFigure
      width={820}
      height={300}
      minWidth={540}
      label="Route learning. A species already recorded in place A by the start of the learning decade, and first recorded in place B during it, counts as one species moved from A to B. Out of the species that were in A and not yet in B, the eligible ones, the share that moved is smoothed and written back as a ROUTE from A to B with its strength q."
      nodes={[
        { id: 't', x: 110, y: 150, r: 40, label: 'Taxon', sub: 'every species, one group', subAt: 'below' },
        { id: 'a', x: 420, y: 56, r: 36, label: 'Region', sub: 'A', subAt: 'right', tone: 'core' },
        { id: 'b', x: 420, y: 244, r: 36, label: 'Region', sub: 'B', subAt: 'right', tone: 'core' },
      ]}
      edges={[
        { from: 't', to: 'a', type: 'RECORDED_IN', props: 'year ≤ T − 10', side: 1 },
        { from: 't', to: 'b', type: 'RECORDED_IN', props: 'T − 9 ≤ year ≤ T', side: -1 },
        { from: 'a', to: 'b', type: 'ROUTE {q}', props: 'written back', tone: 'path', side: -1 },
      ]}
      caption={
        <>
          For every pair of places and each species group, Relate counts <b>moved</b> (in A by T − 10, first recorded in B in the decade to T) and <b>eligible</b> (in A, not yet in B), pulls small counts towards the average and keeps the 40 strongest routes into each place. Four files in <code>queries/learn/</code>, run on each sealed capsule.
        </>
      }
    >
      <g className="gf-aside" transform="translate(540 92)">
        <text y="0" className="gf-aside-h">q(A → B) =</text>
        <text y="26" className="gf-aside-m">(moved + 20 × q_all)</text>
        <line x1="0" x2="196" y1="38" y2="38" />
        <text y="60" className="gf-aside-m">(eligible + 20)</text>
        <text y="96" className="gf-aside-s">q_all: the same count over</text>
        <text y="114" className="gf-aside-s">all species, itself smoothed</text>
        <text y="132" className="gf-aside-s">towards the global rate</text>
      </g>
    </GraphFigure>
  );
}

export function RankingPath() {
  const routes = [
    ['Barbados', '1993', '0.119'],
    ['Dominican Rep.', '1993', '0.106'],
    ['Argentina', '1988', '0.099'],
  ];
  return (
    <GraphFigure
      width={860}
      height={450}
      minWidth={600}
      label="The ranking path, for Spain's insect list as of 2000. The Asian tiger mosquito is recorded in Barbados since 1993, the Dominican Republic since 1993 and Argentina since 1988, among others; each has a ROUTE into Spain with strength 0.119, 0.106 and 0.099. It is not yet recorded in Spain. Its score is one minus the product of one minus each strength: 0.416 over its five routes."
      nodes={[
        { id: 't', x: 110, y: 240, r: 46, label: 'Taxon', sub: 'Asian tiger', sub2: 'mosquito', tone: 'core' },
        ...routes.map(([name, since], i) => ({ id: `a${i}`, x: 440, y: 124 + i * 116, r: 34, label: 'Region', sub: name, sub2: `since ${since}`, tone: 'core' as const })),
        { id: 'b', x: 760, y: 240, r: 46, label: 'Region', sub: 'Spain', sub2: 'as of 2000', tone: 'core' },
      ]}
      edges={[
        { from: 't', to: 'a0', type: 'RECORDED_IN', props: '{year ≤ $asOf}', tone: 'path' },
        { from: 't', to: 'a1', type: '', tone: 'path' },
        { from: 't', to: 'a2', type: '', tone: 'path' },
        ...routes.map(([, , q], i) => ({ from: `a${i}`, to: 'b', type: `ROUTE q ${q}`, tone: 'path' as const, side: (i === 2 ? -1 : 1) as 1 | -1 })),
        { from: 't', to: 'b', type: 'NOT EXISTS { RECORDED_IN }', props: 'not yet recorded in Spain', tone: 'faint', dashed: true, bend: -172, side: 1 },
      ]}
      caption={
        <>
          Three of its five routes into Spain. Score = 1 − (1 − 0.119)(1 − 0.106)(1 − 0.099)(1 − 0.095)(1 − 0.091) = <b>0.416</b>, first on the list. Spain first recorded it in 2004. The query keeps every route it used (<code>via</code>), so the reason travels with the rank.
        </>
      }
    />
  );
}

export function RouteChains() {
  return (
    <GraphFigure
      width={940}
      height={250}
      minWidth={640}
      label="Route chains. From a place where the species is recorded, a chain of up to three ROUTE hops reaches your place. The variable-length part grows backwards from your place, at most two hops, with the capsule year and the species group filtered inside the pattern. A chain scores the product of its hops' strengths."
      nodes={[
        { id: 't', x: 80, y: 150, r: 36, label: 'Taxon' },
        { id: 's', x: 290, y: 150, r: 36, label: 'Region', sub: 'recorded here', tone: 'core' },
        { id: 'm1', x: 500, y: 150, r: 36, label: 'Region', sub: 'stepping stone', tone: 'core' },
        { id: 'm2', x: 690, y: 150, r: 36, label: 'Region', sub: 'stepping stone', tone: 'core' },
        { id: 'b', x: 870, y: 150, r: 36, label: 'Region', sub: 'your place', tone: 'core' },
      ]}
      edges={[
        { from: 't', to: 's', type: 'RECORDED_IN' },
        { from: 's', to: 'm1', type: 'ROUTE', props: 'q₁', tone: 'path' },
        { from: 'm1', to: 'm2', type: 'ROUTE', props: 'q₂', tone: 'path' },
        { from: 'm2', to: 'b', type: 'ROUTE', props: 'q₃', tone: 'path' },
      ]}
      caption={
        <>
          <code>[:ROUTE*1..2 {'{asOf, group}'}]</code> grows back from your place; one more hop out of a recorded place makes chains of up to three. A chain scores q₁ × q₂ × q₃ with <code>reduce</code>. It describes how the routes connect, not a forecast: the stress tests found stepping-stone places do not predict spread.
        </>
      }
    >
      <g className="gf-bracket">
        <path d="M440 64 V52 H930 V64" />
        <text x="685" y="40" textAnchor="middle">variable-length: (b)&lt;-[:ROUTE*1..2]-(a)</text>
      </g>
    </GraphFigure>
  );
}

export function WhatIf() {
  const steps: [string, string, string][] = [
    ['CREATE', 'the sighting', 'the species is recorded in one more place, marked hypothetical'],
    ['CALL { … }', 're-score', 'the watch list, ranked again with that record in the graph'],
    ['DELETE', 'the sighting', 'the hypothetical record is removed'],
    ['RETURN', 'the new ranks', 'the only thing that leaves the statement'],
  ];
  return (
    <figure className="sw-tx not-prose" aria-label="What if, in one statement: create a hypothetical sighting, re-score the list, delete the sighting, return the ranks. Relate runs a statement as one transaction, so the sighting never outlives the query.">
      <div className="sw-tx-box">
        <p className="sw-tx-h">One statement, so one transaction</p>
        <ol>
          {steps.map(([kw, what, note]) => (
            <li key={kw}>
              <code>{kw}</code>
              <b>{what}</b>
              <span>{note}</span>
            </li>
          ))}
        </ol>
      </div>
      <figcaption>
        <code>whatif.cypher</code>. A test in <code>parity.test.ts</code> checks that no sighting is left behind, and the engine room&apos;s console refuses any write.
      </figcaption>
    </figure>
  );
}

export function CapsuleTimeline() {
  const from = 1950, to = 2024, span = to - from;
  const pc = (y: number) => `${((y - from) / span) * 100}%`;
  const caps: [number, string][] = [[1980, 'tuning'], [1990, 'test'], [2000, 'test'], [2010, 'partial']];
  return (
    <figure className="sw-caps not-prose" aria-label="Four sealed capsules. Each holds the first records up to its year and the routes learned from the ten years before it, and nothing after. Its lists are graded on the ten years after it, which only the full store holds.">
      <div className="sw-caps-legend" aria-hidden="true">
        <span><i className="held" /> records it holds</span>
        <span><i className="learn" /> routes learned from</span>
        <span><i className="graded" /> graded against, not in the file</span>
      </div>
      {caps.map(([y, role]) => (
        <div key={y} className="sw-caps-row">
          <span className="sw-caps-name">
            <code>{y}.rl</code>
            <span>{role}</span>
          </span>
          <span className="sw-caps-track" aria-hidden="true">
            <i className="held" style={{ left: 0, width: pc(y + 1) }} />
            <i className="learn" style={{ left: pc(y - 9), width: `${(10 / span) * 100}%` }} />
            <i className="graded" style={{ left: pc(y + 1), width: `${(10 / span) * 100}%` }} />
            <i className="cut" style={{ left: pc(y + 1) }} />
          </span>
        </div>
      ))}
      <div className="sw-caps-axis" aria-hidden="true">
        {[1950, 1970, 1990, 2010].map((y) => (
          <span key={y} style={{ left: pc(y) }}>{y}</span>
        ))}
      </div>
      <figcaption>
        The back-test opens a capsule read-only, makes its lists, and only then opens the full store to see what arrived. An agent handed <code>2000.rl</code> physically can&apos;t see 2001.
      </figcaption>
    </figure>
  );
}

export function Provenance() {
  return (
    <GraphFigure
      width={820}
      height={300}
      minWidth={560}
      label="Tool-call provenance. A Session HAS_CALL each ToolCall, with a timestamp. Each ToolCall TOUCHED the Regions and Taxa it asked about or returned. A Session ANSWERED each Answer, and each Answer is BASED_ON the ToolCalls behind it."
      nodes={[
        { id: 's', x: 100, y: 150, r: 38, label: 'Session' },
        { id: 'c', x: 420, y: 66, r: 40, label: 'ToolCall', sub: 'name, ask, status, rows, ms', subAt: 'above' },
        { id: 'a', x: 420, y: 236, r: 38, label: 'Answer', sub: 'turn, ask, text', subAt: 'right' },
        { id: 'r', x: 730, y: 46, r: 34, label: 'Region', tone: 'core' },
        { id: 'x', x: 730, y: 176, r: 34, label: 'Taxon', tone: 'core' },
      ]}
      edges={[
        { from: 's', to: 'c', type: 'HAS_CALL', props: '{ts :: INTEGER}', tone: 'path' },
        { from: 's', to: 'a', type: 'ANSWERED', props: '{ts}', side: -1 },
        { from: 'a', to: 'c', type: 'BASED_ON', tone: 'path', side: -1 },
        { from: 'c', to: 'r', type: 'TOUCHED' },
        { from: 'c', to: 'x', type: 'TOUCHED', side: -1 },
      ]}
      caption={
        <>
          Written by fixed statements in <code>queries/trail/</code>, one per call, so a call and its edges are kept together or not at all. <code>(session, seq)</code> is a <code>NODE KEY</code>; <code>HAS_CALL.ts</code> must exist and be an integer. A refused call is kept with <code>status: &apos;rolled_back&apos;</code> and touches nothing.
        </>
      }
    />
  );
}

/** The counts the Relate page leads with, read from results/facts.json. */
export function RelateNumbers() {
  const items: [string, string][] = [
    [shown('records'), 'first records, as RECORDED_IN edges with a year'],
    [shown('routes'), 'ROUTE edges, learned in Cypher inside Relate'],
    [`${shown('graph_p100_2000')} vs ${shown('shuffled_2000')}`, 'hits per 100 as of 2000: the learned routes, and the same strengths on shuffled edges'],
    [shown('verify_checks'), 'checks in stowaway verify, which re-runs the test in Relate'],
  ];
  return (
    <div className="sw-yard not-prose">
      {items.map(([v, l]) => (
        <div key={l} className="sw-crate">
          <b>{v}</b>
          <span>{l}</span>
        </div>
      ))}
    </div>
  );
}
