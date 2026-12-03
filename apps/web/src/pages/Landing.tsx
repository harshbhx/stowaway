// The start page, for anyone: what STOWAWAY tells you, for your own country, in the first screen; then how it
// works in three steps, how often it was right before, what you can do with it, who it is for, and plain answers.
// The machinery (Relate features, the graph, the test in full) is on the judges' page, not here.
import { useState } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import { Button } from "@astryxdesign/core/Button";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { Icon } from "@astryxdesign/core/Icon";
import { useScorecard } from "../lib/data";
import { useHome } from "../lib/place";
import { PlacePicker } from "../ui/controls";
import { Globe } from "../ui/Globe";
import { Bookmark, Chat, Download, ListIcon, MapIcon, Route, Search } from "../ui/icons";
import { Verdict } from "../ui/kit";
import { Graded, HeroBoard } from "../ui/Proof";
import { QuickBoard, useQuick } from "../ui/QuickBoard";
import { GROUP_NAME } from "../ui/WatchCard";

const STEPS: { icon: typeof Route; title: string; body: string }[] = [
  { icon: Route, title: "Species travel along the same routes again and again", body: "Insects, plants and diseases ride with trade and travel. When species from one place keep turning up in another, that is a route." },
  { icon: Search, title: "STOWAWAY learns the routes from 79,621 first sightings", body: "Scientists recorded the year each foreign species was first found in 267 countries and islands. The graph learns, from the ten years before, which places send species where." },
  { icon: ListIcon, title: "You get a short list, with a reason for every name", body: "Species already in places with strong routes into yours rank highest. Each one shows where it would come from, so you can check the reasoning." },
];

const JOURNEY: { icon: typeof Route; title: string; body: string; href: string; cta: string }[] = [
  { icon: ListIcon, title: "See what's coming", body: "Your place's overview: the top species to watch, what is already close by, and how the method did there last time.", href: "/dashboard", cta: "Open your overview" },
  { icon: MapIcon, title: "See where it comes from", body: "A map of every route into your country, shaded by strength. Click a country to see its route.", href: "/map", cta: "Open the map" },
  { icon: Chat, title: "Ask why", body: "Ask in plain words. The agent answers from the graph and shows each step it took.", href: "/ask", cta: "Ask a question" },
  { icon: Bookmark, title: "Keep and share it", body: "Save species to a shortlist, download any list as a spreadsheet, or copy a link that reopens it.", href: "/shortlist", cta: "Your shortlist" },
];

const WHO: [string, string][] = [
  ["Plant-protection and biosecurity officers", "Decide which pests to survey for this season, with a reason for each one you can show your team."],
  ["Port and border inspectors", "Know which species ride in from which trading partners, and which are already close by."],
  ["Farm advisers, students and the curious", "Look up a species, see where it has spread, and where it could go next."],
];

const FAQ: [string, string][] = [
  ["Is this a prediction?", "It is a ranking of what is most likely to be recorded next, built from the past. Most species on any list will not arrive within ten years; the list tells you where to look first, not what will happen."],
  ["How do you know it works?", "We wrote the test down before running it: cut the data at the end of 1990 and of 2000, make lists with nothing after the cut, and count what really arrived in the next ten years. The lists found about twice as many arrivals as two simple rules. The scorecard shows the numbers, and the misses."],
  ["Where does the data come from?", "First records from FirstRecords v4.0 (Seebens and colleagues, on Zenodo, CC BY 4.0), and present-day records and common names from GBIF."],
  ["Is anything I do sent anywhere?", "No. The whole graph is built and searched inside your browser tab. Your shortlist stays in this browser. If you choose to let Claude answer on the Ask page, your question and your own key go to Anthropic, nowhere else."],
  ["Does it cost anything?", "No. There is no account and no server. It is open source."],
];

export function Landing() {
  const card = useScorecard();
  const q = useQuick(); // also starts building the graph while the visitor reads
  const { id, places, setHome } = useHome();
  const nav = useNavigate();
  const [open, setOpen] = useState<string | null>(FAQ[0][0]);
  const name = q.target?.name;
  const y00 = card?.years["2000"];
  const ratio = y00 ? y00.relate.p100 / y00.methods.size.p100 : null;
  const top = q.shown?.[0];
  const bestRoute = q.routes[0] ? places?.find((p) => p.id === q.routes[0].from)?.name : undefined;

  return (
    <>
      <section className="lhero" aria-labelledby="hero-title">
        <div className="wrap lhero-copy">
          {card && (
            <RouterLink className="badge" to="/#proof">
              <i className="dot" aria-hidden="true" />
              {card.verdict.result === "PASS" ? "Checked against what really arrived" : "Read how it was graded"}
            </RouterLink>
          )}
          <h1 className="sign" id="hero-title">Which invasive species reaches your country next?</h1>
          <p className="lede">STOWAWAY shows the foreign insects, plants and diseases most likely to turn up in your country, where they would come from, and how often its warnings came true before. Free, private, in your browser.</p>
          <form className="hero-pick" onSubmit={(e) => { e.preventDefault(); nav("/dashboard"); }}>
            <div className="hero-pick-field">{places && id != null && <PlacePicker places={places} value={id} onChange={setHome} label="Your country or island" />}</div>
            <Button type="submit" variant="primary" size="lg" label={name ? `Show ${name}'s list` : "Show my list"} />
          </form>
        </div>
        <div className="lhero-stage">
          <div className="lhero-globe">
            <Globe
              places={q.places}
              target={q.id}
              routes={q.routes}
              tilt={30}
              label={name ? `A globe turned to ${name}, with the routes species would ride in on${bestRoute ? `, strongest from ${bestRoute}` : ""}. Drag to turn it.` : "A globe of the places in the graph"}
            />
          </div>
          {name && (
            <>
              <div className="float-card left" aria-hidden="true">
                <span className="fc-l">Most likely next in {name}</span>
                <span className="fc-v">{top ? top.common ?? <i>{top.name}</i> : "…"}</span>
                <span className="fc-s">{top ? (top.fine || GROUP_NAME[top.group]) : "reading the forecast"}</span>
              </div>
              <div className="float-card right" aria-hidden="true">
                <span className="fc-l">Most of the list rides in from</span>
                <span className="fc-v">{bestRoute ?? "…"}</span>
                <span className="fc-s">{bestRoute ? `${q.routes.length} places drawn on the globe` : q.info ? "learning the routes" : "building the graph"}</span>
              </div>
            </>
          )}
        </div>
        <div className="wrap frame-wrap" id="list">
          <div className="frame">
            <div className="frame-bar" aria-hidden="true">
              <span className="lights"><i /><i /><i /></span>
              <span className="path">stowaway / {name ?? "…"} / watch list / today</span>
            </div>
            <QuickBoard q={q} limit={5} picker={false} />
          </div>
        </div>
      </section>

      <div className="wrap page">
        <section className="section" aria-labelledby="how" id="how">
          <div className="section-head center">
            <h2 className="h2" id="how-h">How it works</h2>
            <p className="body">No forecasting jargon: three ideas, each one checkable.</p>
          </div>
          <ol className="steps3">
            {STEPS.map((s, i) => (
              <li key={s.title}>
                <span className="step-icon" aria-hidden="true"><Icon icon={s.icon} /></span>
                <span className="step-n">Step {i + 1}</span>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="section" aria-labelledby="proof-h" id="proof">
          <div className="split-head">
            <h2 className="h2" id="proof-h">It was right before. We wrote the test down first.</h2>
            <p className="body">We cut the data at the end of 2000, made lists with nothing after it, and counted what really arrived in the next ten years. Here is Spain's insect list from that test; green means it arrived.</p>
          </div>
          <div className="proof-grid">
            <div className="proof-panel">
              <div className="big-ratio">
                <span className="figure num">{ratio ? ratio.toFixed(1) : "…"}<span>×</span></span>
                <span className="body">as many species that really arrived as a simple rule found: "watch for the species already in the most places".</span>
              </div>
              {card && <div><Verdict result={card.verdict.result} /></div>}
              {y00 && <Graded y={y00} />}
              <p className="small quiet" style={{ margin: 0 }}>Most picks still miss, and we show the misses. <RouterLink to="/scorecard">The full scorecard</RouterLink> has every number, and the stress tests.</p>
            </div>
            <HeroBoard />
          </div>
        </section>

        <section className="section" aria-labelledby="do-h">
          <div className="section-head center">
            <h2 className="h2" id="do-h">From a question to a plan</h2>
            <p className="body">Everything runs in your browser. Pick your place once; every page starts there.</p>
          </div>
          <div className="tiles four">
            {JOURNEY.map((j) => (
              <RouterLink key={j.title} className="tile" to={j.href}>
                <span className="tile-icon" aria-hidden="true"><Icon icon={j.icon} size="sm" /></span>
                <h3>{j.title}</h3>
                <p>{j.body}</p>
                <span className="go">{j.cta}</span>
              </RouterLink>
            ))}
          </div>
        </section>

        <section className="section" aria-labelledby="who-h">
          <div className="split-head">
            <h2 className="h2" id="who-h">Who it's for</h2>
            <p className="body">People who can't watch for everything and need a short list they can defend. No account, and nothing leaves your browser.</p>
          </div>
          <div className="tiles">
            {WHO.map(([t, b]) => <div key={t} className="tile"><h3>{t}</h3><p>{b}</p></div>)}
          </div>
        </section>

        <section className="section faq" aria-labelledby="faq-h">
          <div className="section-head center"><h2 className="h2" id="faq-h">Questions</h2></div>
          <div className="faq-list">
            {FAQ.map(([qq, a]) => (
              <Collapsible key={qq} trigger={<span className="faq-q">{qq}</span>} isOpen={open === qq} onOpenChange={(o) => setOpen(o ? qq : null)}>
                <p className="faq-a">{a}</p>
              </Collapsible>
            ))}
          </div>
        </section>

        <section className="cta-band" aria-labelledby="close">
          <div style={{ display: "grid", gap: 12 }}>
            <h2 className="h2" id="close">See what could reach {name ?? "your country"} next.</h2>
            <p className="body">Takes a few seconds. Nothing to sign up for.</p>
          </div>
          <div className="hero-cta">
            <Button variant="primary" size="lg" label="Open your overview" href="/dashboard" />
            <Button size="lg" label="Download today's list" icon={<Icon icon={Download} size="sm" />} href={`/watch?place=${id ?? ""}&year=2023&group=all`} />
          </div>
        </section>
      </div>
    </>
  );
}
