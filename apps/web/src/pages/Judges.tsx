// For judges: everything needed to judge STOWAWAY in ten minutes, in the order of the hackathon's criteria.
// The app itself stays free of this; visitors who want the machinery come here.
import { Link as RouterLink } from "react-router-dom";
import { Button } from "@astryxdesign/core/Button";
import { useScorecard } from "../lib/data";
import { Architecture } from "../ui/Architecture";
import { A, Verdict } from "../ui/kit";
import { LiveGraph } from "../ui/LiveGraph";
import { Graded, HeroBoard, RelateLedger } from "../ui/Proof";
import { REPO } from "../ui/Shell";
import { Story } from "../ui/Story";

const CRITERIA: { n: string; title: string; weight: string; points: string[]; links: [string, string][] }[] = [
  {
    n: "relate", title: "Use of Relate", weight: "30",
    points: [
      "The whole job runs in Relate: routes are learned and species ranked by Cypher inside Relate, from Python, the browser (WebAssembly) and Node.",
      "One file, data/stowaway.rl, plus sealed capsules for 1980 to 2010 that hold nothing after their year.",
      "Full-text, vector and point indexes; a what-if inside one transaction; Relate's own MCP server on a capsule.",
      "A bug found in Relate (a forked process hangs opening a store), with a tested fix filed upstream.",
    ],
    links: [["/engine", "Engine room"], ["/docs/relate", "How it uses Relate"], ["https://github.com/relatedb/relate/issues/1227", "Upstream issue 1227"]],
  },
  {
    n: "functionality", title: "Functionality", weight: "25",
    points: [
      "Live at stowaway.byharsh.cv, no account, no server: the graph is built in your tab and kept in browser storage.",
      "Overview, map, watch lists with Reveal, species, Ask, shortlist, CSV and share links.",
      "31 pipeline tests, 108 unit tests, 53 browser tests checked with axe in both colour modes, all in CI.",
    ],
    links: [["/dashboard", "Open the app"], [`${REPO}/actions`, "CI runs"]],
  },
  {
    n: "usefulness", title: "Usefulness", weight: "20",
    points: [
      "For plant-protection officers, port inspectors and farm advisers who must pick a few pests to watch for, and for anyone curious: Pip, a drawn guide, explains every page in plain words.",
      "Each species comes with the routes behind it, and the method was graded on the ten years after each cut.",
      "It says what it can't do: most picks still miss, and the limits page lists the rest.",
    ],
    links: [["/scorecard", "Scorecard"], ["/docs/limits", "Limits"]],
  },
  {
    n: "docs", title: "Documentation", weight: "15",
    points: [
      "A user guide for non-technical visitors, a glossary shared with the site's tips, an architecture page, the model, the data, every query and the CLI.",
      "A pre-registration committed before the test ran, a decisions log, a research log and a red-team log.",
      "llms.txt, AGENTS.md and an MCP setup page for agents.",
    ],
    links: [["/docs/", "Docs"], ["/docs/architecture", "Architecture"], [`${REPO}#readme`, "README"]],
  },
  {
    n: "creativity", title: "Creativity", weight: "10",
    points: [
      "A forecaster that grades itself: the same query run on the graph as it stood in 1990 and 2000, checked against what arrived next.",
      "A forecast for today sealed with its hash on 3 December 2026, to be checked in years to come.",
      "An agent that cannot see the future: Relate's MCP server on a sealed capsule.",
    ],
    links: [["/docs/forecasts", "Sealed forecasts"], ["/ask", "Ask STOWAWAY"]],
  },
];

export function Judges() {
  const card = useScorecard();
  const y90 = card?.years["1990"];
  const y00 = card?.years["2000"];
  return (
    <>
      <div className="page-head center">
        <div className="wrap">
          <h1 className="sign page-title">For judges</h1>
          <p className="lede">STOWAWAY in ten minutes: what it does with Relate, how to check the result yourself, and where every part lives. The app keeps this out of the way of its users; it is all here.</p>
          <div className="hero-cta" style={{ justifyContent: "center" }}>
            <Button variant="primary" label="Open the app" href="/dashboard" />
            <Button label="Read the scorecard" href="/scorecard" />
            <Button variant="ghost" label="Source on GitHub" href={REPO} />
          </div>
        </div>
      </div>

      <div className="wrap page">
        <section className="section" aria-labelledby="check">
          <div className="split-head">
            <h2 className="h2" id="check">Check the result in 30 seconds</h2>
            <p className="body">One command re-runs the registered test in Relate from the committed files and checks every published hash: the stores, the sealed capsules, the pre-registration and the sealed forecast. Python 3.10 or later, nothing to download.</p>
          </div>
          <pre className="cmd" tabIndex={0} aria-label="Commands to check the result"><code>{`git clone ${REPO} && cd stowaway\npip install -e pipeline && stowaway verify`}</code></pre>
          <div className="tiles four">
            <div className="tile"><h3>LLM features</h3><p>Ask STOWAWAY works with no key (a built-in planner). To let Claude drive, paste your own Anthropic key on the Ask page; the default model is Claude Sonnet 5.5 (Haiku 5.5 and Opus 5.5 can be chosen). The key goes only to api.anthropic.com.</p></div>
            <div className="tile"><h3>Where to look first</h3><p>The overview for your country, then a watch list from 2000 with Reveal pressed: the green marks are species that really arrived in the ten years after the list was made.</p></div>
            <div className="tile"><h3>Agents</h3><p>The same 13 tools run as an MCP server for Claude Code, Claude Desktop or Cursor, and the site publishes llms.txt.</p><A href="/docs/agents">Set it up</A></div>
            <div className="tile"><h3>Honesty</h3><p>The test was registered before it ran. It passed; most picks still miss, and the site shows the misses.</p>{card && <Verdict result={card.verdict.result} />}</div>
          </div>
        </section>

        <section className="section" aria-labelledby="criteria">
          <div className="split-head">
            <h2 className="h2" id="criteria">The judging criteria, one by one</h2>
            <p className="body">The hackathon weighs five things. Here is what STOWAWAY offers for each, with a link to see it.</p>
          </div>
          <div className="criteria">
            {CRITERIA.map((c) => (
              <article key={c.n} className="crit" aria-labelledby={`c-${c.n}`}>
                <header><h3 id={`c-${c.n}`}>{c.title}</h3><span className="weight">{c.weight}%</span></header>
                <ul>{c.points.map((p) => <li key={p}>{p}</li>)}</ul>
                <div className="crit-links">{c.links.map(([href, label]) => <A key={href} href={href}>{label}</A>)}</div>
              </article>
            ))}
          </div>
        </section>

        <section className="section" aria-labelledby="arch">
          <div className="split-head">
            <h2 className="h2" id="arch">How it fits together</h2>
            <p className="body">Python builds and grades the graph once; the same Relate store and the same Cypher files then serve the site, the agent and the MCP server. <A href="/docs/architecture">The architecture page</A> walks through each part.</p>
          </div>
          <div className="card"><Architecture /></div>
        </section>

        <section className="section" aria-labelledby="proof">
          <div className="split-head">
            <h2 className="h2" id="proof">The registered test</h2>
            <p className="body">Lists made with records up to 1990 and 2000, graded on the ten years that followed, against two simple rules: the species already in the most places, and the species already in your neighbours.</p>
          </div>
          <div className="proof-grid">
            <div className="proof-panel">
              {y00 && <Graded y={y00} />}
              {y90 && <Graded y={y90} />}
              <RouterLink className="card-link" to="/scorecard">The full scorecard, with 75 stress tests</RouterLink>
            </div>
            <HeroBoard />
          </div>
        </section>

        <Story />

        <section className="section" aria-labelledby="graph">
          <div className="split-head">
            <h2 className="h2" id="graph">The graph behind one list</h2>
            <p className="body">Spain's insect list as it was scored with records up to 2000: species, the places they were already recorded in, and the routes from those places into Spain. The exact pattern the watch-list query matches, drawn from the rows it returned in this tab.</p>
          </div>
          <div className="board graph-pane"><LiveGraph place={80} placeName="Spain" year={2000} group="insects" /></div>
        </section>

        <section className="section" aria-labelledby="relate">
          <div className="split-head">
            <h2 className="h2" id="relate">Every Relate feature it uses</h2>
            <p className="body">Relate is Neo4j's embedded graph database. STOWAWAY uses it for the whole job, from learning the routes to every answer on this site.</p>
          </div>
          <RelateLedger />
        </section>
      </div>
    </>
  );
}
