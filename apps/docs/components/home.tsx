// The docs home: what STOWAWAY is and for whom, the registered result, and three ways in, on the first screen.
// Every number is read from results/facts.json (components/facts.ts). Server-rendered and static: no script, no shift.
import Link from 'next/link';
import type { ReactNode } from 'react';
import { GraphFigure, type GEdge, type GNode } from './graph-figure';
import { shown, value, type FactKey } from './facts';
import { source } from '@/lib/source';
import meta from '@/content/docs/meta.json';

function Arrow() {
  return (
    <svg className="sw-arrow" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <path d="M3 8h9M8.5 4.5 12 8l-3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Tick() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <path d="M5 8.2 7.1 10.2 11 6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// ------------------------------------------------------------------------------------------------ the result, drawn

type Row = { name: string; k: FactKey; tone: 'graph' | 'shuffled' | 'rule' | 'chance' };
const rows = (y: 1990 | 2000): Row[] => [
  { name: 'Routes learned in Relate', k: `graph_p100_${y}`, tone: 'graph' },
  { name: 'Routes shuffled*', k: `shuffled_${y}`, tone: 'shuffled' },
  { name: 'Neighbour rule', k: `neighbour_p100_${y}`, tone: 'rule' },
  { name: 'Size rule', k: `size_p100_${y}`, tone: 'rule' },
  { name: 'Chance', k: `chance_${y}`, tone: 'chance' },
];

export function ProofChart() {
  const max = 10;
  return (
    <figure className="sw-bars">
      <figcaption className="sw-bars-head">
        <b>Hits per 100 top picks</b>
        <span>Species on a place&apos;s top 100 that were first recorded there in the next ten years, averaged over the {shown('places_scored')} places with the most records</span>
      </figcaption>
      {([1990, 2000] as const).map((y) => (
        <div key={y} className="sw-bars-year" role="list" aria-label={`Lists made from records up to ${y}`}>
          <p className="sw-bars-y">Records up to {y}</p>
          {rows(y).map((r) => (
            <div key={r.k} role="listitem" className={`sw-bar ${r.tone}`}>
              <span className="sw-bar-name">{r.name}</span>
              <span className="sw-bar-track" aria-hidden="true">
                <i style={{ width: `${Math.max(0.6, (value(r.k) / max) * 100)}%` }} />
              </span>
              <b className="sw-bar-v">{shown(r.k)}</b>
            </div>
          ))}
        </div>
      ))}
      <p className="sw-bars-foot">
        * The same route strengths pointed from random places, the average of {shown('shuffle_runs')} shuffles: a stress test defined after the registered one.
      </p>
    </figure>
  );
}

// ------------------------------------------------------------------------------------------------ the first screen

const doors: { href: string; kicker: string; title: string; body: ReactNode }[] = [
  {
    href: '/docs/judges',
    kicker: 'For judges',
    title: 'Judge it in 5 minutes',
    body: 'Five steps, one per judging criterion: the link to open, what you will see, and the file that proves it.',
  },
  {
    href: '/docs/relate',
    kicker: 'Relate and connected context',
    title: 'How it uses Relate',
    body: 'What the graph does that a table can’t: routes learned in Cypher, a three-hop ranking, sealed capsules, Relate in your tab, every lookup kept as a node.',
  },
  {
    href: '/docs/quickstart',
    kicker: 'For builders',
    title: 'Run it yourself',
    body: (
      <>
        <code>stowaway verify</code> re-runs the registered test from the committed files: {shown('verify_checks')} checks, no download. Or open the site: no install, no account.
      </>
    ),
  },
];

export function HomeHero() {
  return (
    <section className="sw-home" aria-labelledby="sw-home-title">
      <Link href="/docs/results" className="sw-home-proofline">
        <Tick />
        Pre-registered test: {shown('verdict')} in both years
        <Arrow />
      </Link>
      <h1 id="sw-home-title">Which foreign species reaches your country next?</h1>
      <p className="sw-home-lede">
        STOWAWAY tells plant-protection officers, port inspectors and farm advisers which foreign species are most likely to be recorded in their country next, and why, from one Relate graph of {shown('records')} first records.
      </p>

      <div className="sw-proof">
        <div className="sw-proof-story">
          <p className="sw-kicker">Checked against what really arrived</p>
          <p className="sw-proof-big">
            Given only the records up to 2000, it put the Asian tiger mosquito first on Spain&apos;s insect watch list. Spain first recorded it in 2004.
          </p>
          <p>
            That is one list. The registered test makes lists for {shown('places_scored')} places from sealed copies of the graph that hold nothing after 1990 or 2000. The graph found{' '}
            <b>{shown('vs_size_1990')}&times; and {shown('vs_size_2000')}&times;</b> the size rule&apos;s real arrivals (the bar was {shown('bar_size')}&times;) and{' '}
            <b>{shown('vs_neighbour_1990')}&times; and {shown('vs_neighbour_2000')}&times;</b> the neighbour rule&apos;s (the bar was {shown('bar_neighbour')}&times;). The bars were hashed before the test ran. Most picks still miss.
          </p>
          <p className="sw-proof-links">
            <Link href="/docs/judges#check-the-result-stowaway-verify">Re-run it in Relate</Link>
            <Link href="/docs/results">The full results</Link>
            <Link href="/docs/not-claimed">What it does not claim</Link>
          </p>
        </div>
        <ProofChart />
      </div>

      <nav className="sw-doors" aria-label="Three ways in">
        {doors.map((d) => (
          <Link key={d.href} href={d.href} className="sw-door">
            <span className="sw-door-k">{d.kicker}</span>
            <span className="sw-door-t">
              {d.title}
              <Arrow />
            </span>
            <span className="sw-door-b">{d.body}</span>
          </Link>
        ))}
      </nav>
    </section>
  );
}

// ------------------------------------------------------------------------------------------------ the graph model

const wideNodes: GNode[] = [
  { id: 'session', x: 150, y: 96, r: 34, label: 'Session' },
  { id: 'call', x: 500, y: 96, r: 40, label: 'ToolCall', sub: 'name, ask, status, rows, ms', subAt: 'above' },
  { id: 'answer', x: 850, y: 96, r: 34, label: 'Answer' },
  { id: 't', x: 150, y: 330, r: 46, label: 'Taxon', sub: `${shown('species')} species`, tone: 'core' },
  { id: 'a', x: 500, y: 330, r: 46, label: 'Region', sub: 'a place it is already in', tone: 'core' },
  { id: 'b', x: 850, y: 330, r: 46, label: 'Region', sub: 'your place', sub2: `one of ${shown('places')}`, tone: 'core' },
];
const wideEdges: GEdge[] = [
  { from: 't', to: 'a', type: 'RECORDED_IN', props: '{year, confidence}', note: `${shown('records')} first records`, tone: 'path' },
  { from: 'a', to: 'b', type: 'ROUTE', props: '{asOf, group, q, moved, eligible}', note: `${shown('routes')}, learned in Cypher`, tone: 'path' },
  { from: 't', to: 'b', type: 'SEEN_IN', props: '{records}', note: `${shown('seen_in')} from GBIF, full store only`, tone: 'faint', dashed: true, bend: 112, side: -1 },
  { from: 'session', to: 'call', type: 'HAS_CALL', props: '{ts}' },
  { from: 'answer', to: 'call', type: 'BASED_ON' },
  { from: 'call', to: 't', type: 'TOUCHED', tone: 'faint', dashed: true },
  { from: 'call', to: 'b', type: 'TOUCHED', tone: 'faint', dashed: true },
];

const tallNodes: GNode[] = [
  { id: 't', x: 170, y: 64, r: 42, label: 'Taxon', sub: `${shown('species')}`, sub2: 'species', subAt: 'left', tone: 'core' },
  { id: 'a', x: 170, y: 262, r: 42, label: 'Region', sub: 'a place it is', sub2: 'already in', subAt: 'left', tone: 'core' },
  { id: 'b', x: 170, y: 460, r: 42, label: 'Region', sub: 'your place', sub2: `one of ${shown('places')}`, subAt: 'left', tone: 'core' },
];
const tallEdges: GEdge[] = [
  { from: 't', to: 'a', type: 'RECORDED_IN', props: '{year}', note: `${shown('records')}`, tone: 'path' },
  { from: 'a', to: 'b', type: 'ROUTE', props: '{asOf, group, q}', note: `${shown('routes')}`, tone: 'path' },
];

export function GraphModel() {
  const label = `The graph model. A Taxon, one of ${shown('species')} species, is RECORDED_IN a Region with a year (${shown('records')} first records). A ROUTE runs from that Region to your Region, with a strength q for each species group and capsule year (${shown('routes')} routes, learned in Cypher). SEEN_IN links a Taxon to a Region where GBIF holds records today (${shown('seen_in')}). In your browser tab, each agent lookup is a ToolCall node: a Session HAS_CALL it, an Answer is BASED_ON it, and it TOUCHED the places and species it read.`;
  const caption = (wide: boolean) => (
    <>
      The accent arrows are the path <code>watchlist.cypher</code> walks: species, the places it is already in, the routes into your place, every hop filtered by year.{' '}
      {wide
        ? <>Dashed: GBIF evidence, and the agent&apos;s lookups, kept in the same graph.</>
        : <>The same graph also holds GBIF evidence (<code>SEEN_IN</code>) and the agent&apos;s lookups (<code>ToolCall</code>); a wider screen draws them.</>}{' '}
      Each <code>Region</code> also sits <code>IN</code> one of 12 subregions and 7 continents, which the neighbour rule uses. Every property: <Link href="/docs/relate#the-graph-in-full">How it uses Relate</Link>.
    </>
  );
  return (
    <div className="sw-gm">
      <GraphFigure className="sw-gm-wide" width={1000} height={510} minWidth={0} label={label} nodes={wideNodes} edges={wideEdges} caption={caption(true)} />
      <GraphFigure className="sw-gm-tall" width={360} height={540} minWidth={0} label={label} nodes={tallNodes} edges={tallEdges} caption={caption(false)} />
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ a quote, with context

export function Quote({ children, by, role }: { children: ReactNode; by: string; role?: string }) {
  return (
    <figure className="sw-quote not-prose">
      <blockquote>{children}</blockquote>
      <figcaption>
        <b>{by}</b>
        {role && <span>{role}</span>}
      </figcaption>
    </figure>
  );
}

// ------------------------------------------------------------------------------------------------ every page, in order

export function DocsMap() {
  const sections: { name: string; pages: { url: string; title: string; description?: string }[] }[] = [];
  for (const entry of meta.pages) {
    const sep = entry.match(/^---(.+)---$/);
    if (sep) {
      sections.push({ name: sep[1], pages: [] });
      continue;
    }
    if (entry === 'index') continue;
    const page = source.getPage([entry]);
    if (page && sections.length) sections[sections.length - 1].pages.push({ url: page.url, title: page.data.title, description: page.data.description });
  }
  return (
    <div className="sw-map not-prose">
      {sections.map((s) => (
        <section key={s.name}>
          <h3>{s.name}</h3>
          <ul>
            {s.pages.map((p) => (
              <li key={p.url}>
                <Link href={p.url}>{p.title}</Link>
                {p.description && <span>{p.description}</span>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
