// For judges: everything needed to judge STOWAWAY in ten minutes, in the order of the hackathon's criteria.
// The app itself stays free of this; visitors who want the machinery come here.
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { CodeBlock } from "@astryxdesign/core/CodeBlock";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { useScorecard } from "../lib/data";
import { Architecture } from "../ui/Architecture";
import { A, NextSteps, PageContext, SiteHead, Verdict } from "../ui/kit";
import { Gavel, ListIcon } from "../ui/icons";
import { LiveCard } from "../ui/LiveCard";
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
      "Full-text, vector and point indexes; a what-if inside one transaction; every agent lookup kept as a ToolCall node (the cookbook's provenance recipe); Relate's own MCP server on a capsule.",
      "A bug found in Relate (a forked process hangs opening a store), with a tested fix filed upstream.",
    ],
    links: [["/engine", "Engine room"], ["/docs/relate", "How it uses Relate"], ["https://github.com/relatedb/relate/issues/1227", "Upstream issue 1227"]],
  },
  {
    n: "functionality", title: "Functionality", weight: "25",
    points: [
      "Live at stowaway.byharsh.cv, no account, no key: the graph is built in your tab and kept in browser storage. Two small server routes: one lets Claude answer on the site's key, the other keeps anonymous weekly counts of the lists opened.",
      "Overview, map, watch lists with Reveal, species, Ask, shortlist, CSV, a printed briefing and share links, built from the Astryx design system end to end and usable on a phone.",
      "Pipeline, unit and browser tests, the browser ones checked with axe in both colour modes and at phone width, all in CI; JUDGE.md in the repo has the current counts.",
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
      "A pre-registration committed before the test ran, a decisions log, a research log, a red-team log of every round of attacks on our own entry (one of them an end-to-end product audit) and the design system in DESIGN.md.",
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

const FIRST: [string, string, ("agents" | "verdict")?][] = [
  ["LLM features", "Claude answers on the Ask page with nothing to set up: it runs on the site's key, through a server route that sends only the site's own prompt and tools, and answers a repeated question at once from a 7-day cache. The default model is Claude Sonnet 5.5 (Haiku 5.5 can be chosen; Opus 5.5 with your own key, which goes only to api.anthropic.com). Ask Pip explains any word on any page of the app. The built-in planner needs no model at all."],
  ["Where to look first", "The overview for your country, then a watch list from 2000 with Reveal pressed: the green marks are species that really arrived in the ten years after the list was made."],
  ["Agents", "The same 14 tools run as an MCP server for Claude Code, Claude Desktop or Cursor, and the site publishes llms.txt.", "agents"],
  ["Honesty", "The test was registered before it ran. It passed; most picks still miss, and the site shows the misses.", "verdict"],
];

export function Judges() {
  const card = useScorecard();
  const y90 = card?.years["1990"];
  const y00 = card?.years["2000"];
  return (
    <>
      <div className="page-head center">
        <div className="wrap">
          <VStack gap={5} hAlign="center">
            <Heading level={1} type="display-1">For judges</Heading>
            <div className="lede"><Text type="large" color="secondary" weight="normal">STOWAWAY in ten minutes: what it does with Relate, how to check the result yourself, and where every part lives. The app keeps this out of the way of its users; it is all here.</Text></div>
            <PageContext
              items={[
                { icon: Gavel, label: "Relate by Neo4j Hackathon 2026" },
                { icon: ListIcon, label: "The five criteria, in the hackathon's order" },
                card && { label: <Verdict result={card.verdict.result} /> },
              ]}
            />
            <HStack gap={2} wrap="wrap" hAlign="center">
              <Button variant="primary" label="Open the app" href="/dashboard" />
              <Button label="Read the scorecard" href="/scorecard" />
              <Button variant="ghost" label="Source on GitHub" href={REPO} />
            </HStack>
          </VStack>
        </div>
      </div>

      <div className="wrap page">
        <section className="section" aria-labelledby="check">
          <SiteHead split id="check" title="Check the result in about a minute">One command re-runs the registered test in Relate from the committed files and checks every published hash: the stores, the sealed capsules, the pre-registration and the sealed forecast. Python 3.10 or later, nothing to download.</SiteHead>
          <CodeBlock language="bash" title="Terminal" width="100%" code={`git clone ${REPO} && cd stowaway\npip install -e pipeline && stowaway verify`} />
          <Grid columns={{ minWidth: 240 }} gap={4}>
            {FIRST.map(([title, body, extra]) => (
              <Card key={title} height="100%">
                <VStack gap={2}>
                  <Heading level={3}>{title}</Heading>
                  <Text color="secondary">{body}</Text>
                  {extra === "agents" && <A href="/docs/agents">Set it up</A>}
                  {extra === "verdict" && card && <div><Verdict result={card.verdict.result} /></div>}
                </VStack>
              </Card>
            ))}
          </Grid>
        </section>

        <section className="section" aria-labelledby="criteria">
          <SiteHead split id="criteria" title="The judging criteria, one by one">The hackathon weighs five things. Here is what STOWAWAY offers for each, with a link to see it.</SiteHead>
          <Grid columns={{ minWidth: 320 }} gap={4}>
            {CRITERIA.map((c) => (
              <Card key={c.n} height="100%">
                <article className="crit" aria-labelledby={`c-${c.n}`}>
                  <VStack gap={3}>
                    <HStack gap={3} hAlign="between" vAlign="center">
                      <Heading level={3} id={`c-${c.n}`}>{c.title}</Heading>
                      <Text type="supporting" hasTabularNumbers>{c.weight}% of the score</Text>
                    </HStack>
                    <ul className="crit-points">{c.points.map((p) => <li key={p}><Text color="secondary">{p}</Text></li>)}</ul>
                    <HStack gap={4} wrap="wrap">{c.links.map(([href, label]) => <A key={href} href={href}>{label}</A>)}</HStack>
                  </VStack>
                </article>
              </Card>
            ))}
          </Grid>
        </section>

        <section className="section" aria-labelledby="arch">
          <SiteHead split id="arch" title="How it fits together">Python builds and grades the graph once; the same Relate store and the same Cypher files then serve the site, the agent and the MCP server. <A href="/docs/architecture">The architecture page</A> walks through each part.</SiteHead>
          <Card><Architecture /></Card>
        </section>

        <section className="section" aria-labelledby="proof">
          <SiteHead split id="proof" title="The registered test">Lists made with records up to 1990 and 2000, graded on the ten years that followed, against two simple rules: the species already in the most places, and the species already in your neighbours.</SiteHead>
          <div className="proof-grid">
            <Card>
              <VStack gap={6}>
                {y00 && <Graded y={y00} />}
                {y90 && <Graded y={y90} />}
                <A href="/scorecard">The full scorecard, with 75 stress tests</A>
              </VStack>
            </Card>
            <HeroBoard />
          </div>
        </section>

        <section className="section" aria-label="Early signals since sealing">
          <LiveCard />
        </section>

        <Story />

        <section className="section" aria-labelledby="graph">
          <SiteHead split id="graph" title="The graph behind one list">Spain's insect list as it was scored with records up to 2000: species, the places they were already recorded in, and the routes from those places into Spain. The exact pattern the watch-list query matches, drawn from the rows it returned in this tab.</SiteHead>
          <Card><LiveGraph place={80} placeName="Spain" year={2000} group="insects" /></Card>
        </section>

        <section className="section" aria-labelledby="relate">
          <SiteHead split id="relate" title="Every Relate feature it uses">Relate is Neo4j's embedded graph database. STOWAWAY uses it for the whole job, from learning the routes to every answer on this site.</SiteHead>
          <RelateLedger />
        </section>

        <NextSteps
          title="Now try it on a country you know"
          actions={
            <>
              <Button variant="primary" size="lg" label="Open the app" href="/dashboard" />
              <Button size="lg" label="Read the scorecard" href="/scorecard" />
              <Button size="lg" variant="ghost" label="Open the engine room" href="/engine" />
            </>
          }
        >
          The overview opens on your place. Every list there runs on the same queries, in this tab.
        </NextSteps>
      </div>
    </>
  );
}
