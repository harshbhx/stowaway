// The start page, for anyone, including people who have never thought about foreign species.
// First screen: the question, your country, and the globe with Pip. Then your live list, how it works
// in four plain steps (Pip shows each), how often it was right before (counted in 100s, not percent),
// what you can do with it, the words it uses, who it's for, and plain answers.
// The machinery (Relate features, the graph, the full test) is on the judges' page, not here.
import { useState } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import { Button } from "@astryxdesign/core/Button";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { useScorecard } from "../lib/data";
import { useHome } from "../lib/place";
import { WORDS, type WordKey } from "../lib/words";
import { PlacePicker } from "../ui/controls";
import { Globe } from "../ui/Globe";
import { Bookmark, Chat, Check, Close, Download, ListIcon, MapIcon } from "../ui/icons";
import { Verdict } from "../ui/kit";
import { PerHundred, fmt } from "../ui/PerHundred";
import { Pip } from "../ui/pip/Pip";
import type { PipMood } from "../ui/pip/pipSvg";
import { usePipPrefs } from "../ui/pip/prefs";
import { HeroBoard } from "../ui/Proof";
import { QuickBoard, useQuick } from "../ui/QuickBoard";
import { the } from "../lib/names";

const JOURNEY: { icon: typeof ListIcon; title: string; body: string; href: string; cta: string }[] = [
  { icon: ListIcon, title: "See what's coming", body: "Your country's overview: the species to watch first, what is already close by, and how the method did there last time.", href: "/dashboard", cta: "Open your overview" },
  { icon: MapIcon, title: "See where it comes from", body: "A world map of the routes into your country. Tap a country to see what has moved from there to you.", href: "/map", cta: "Open the map" },
  { icon: Chat, title: "Ask why", body: "Ask in your own words. The agent answers from the records and lists each lookup it made, so you can check it.", href: "/ask", cta: "Ask a question" },
  { icon: Bookmark, title: "Keep and share it", body: "Save species to a shortlist, download any list as a spreadsheet, or copy a link that reopens it.", href: "/shortlist", cta: "Your shortlist" },
];

const WHO: [string, string][] = [
  ["Plant-protection and biosecurity officers", "Decide which species to survey for this season, with a reason for each one you can show your team."],
  ["Port and border inspectors", "Know which species ride in from which trading partners, and which are already close by."],
  ["Farmers, gardeners, teachers and the curious", "Look up a species, see where it has spread, and where it could go next. No science background needed."],
];

const GLOSSARY: WordKey[] = ["foreign", "invasive", "record", "route", "watchlist", "backtest"];

export function Landing() {
  const card = useScorecard();
  const q = useQuick(); // also starts building the graph while the visitor reads
  const { id, places, setHome } = useHome();
  const nav = useNavigate();
  const { on: pipOn, isClosed, setClosed } = usePipPrefs();
  const name = q.target ? the(q.target.name) : undefined;
  const y00 = card?.years["2000"];
  const bestRoute = q.routes[0] ? places?.find((p) => p.id === q.routes[0].from)?.name : undefined;

  const steps: { mood: PipMood; crate?: boolean; title: string; body: string }[] = [
    { mood: "idle", crate: true, title: "Species travel with people", body: "Seeds ride in soil, insects in wood and fruit, small animals in the water ships carry. When one is found somewhere new, someone writes down the year: a first record." },
    { mood: "searching", title: "Those records show the routes", body: "STOWAWAY reads 79,621 first records from 267 countries and islands. When species found in one place keep turning up in another a few years later, that is a route." },
    { mood: "thinking", title: "Your list follows the routes in", body: "Species already living in places with strong routes into yours, but not yet recorded in yours, go to the top. Every name shows the places it would come from." },
    {
      mood: "happy",
      title: "We checked it on the past",
      body: y00
        ? `We made lists from the records up to 2000 and counted what was recorded by 2010: about ${fmt(y00.relate.p20)} in every 100 species named. A simple rule found about ${fmt(y00.methods.size.p20)}. Most names still miss, and we show the misses.`
        : "We made lists from the records up to 2000 and counted what was recorded by 2010. Most names still miss, and we show the misses.",
    },
  ];
  const FAQ: [string, string][] = [
    ["Do I need to know any science?", "No. The first time you open each page of the app, a short note in plain words says what it shows, and words like route or first record have a small (i) beside them that explains them. Pip, the beetle, keeps you company; you can turn Pip off in the sidebar."],
    ["Is this a prediction?", "It is a ranking of what is most likely to be recorded next, built from the past. Most species on any list will not be recorded within ten years; the list tells you where to look first, not what will happen."],
    ["Will every species on my list cause harm?", "No. A foreign species is not always harmful, and STOWAWAY can't tell which ones will be. It tells you which are most likely to turn up; local experts decide which matter."],
    ["How do you know it works?", "We wrote the test down before running it: cut the records at the end of 1990 and of 2000, make lists with nothing after the cut, and count what really arrived in the next ten years. The lists found about twice as many arrivals as two simple rules. The scorecard shows every number, and the misses."],
    ["Where does the data come from?", "First records from FirstRecords v4.0 (Seebens and colleagues, on Zenodo, CC BY 4.0), and present-day records and common names from GBIF."],
    ["Is anything I do sent anywhere?", "No. The whole graph is built and searched inside your browser tab, and your shortlist stays in this browser. If you choose to let Claude answer on the Ask page, your question and your own key go to Anthropic, nowhere else."],
    ["Does it cost anything?", "No. There is no account and no server. It is open source."],
  ];
  const [open, setOpen] = useState<string | null>(FAQ[0][0]);
  const hello = pipOn && !isClosed("hello");

  return (
    <>
      <section className="lhero" aria-labelledby="hero-title">
        <div className="wrap lhero-grid">
          <div className="lhero-copy">
            {card && (
              <RouterLink className="hero-proof" to="/#proof">
                <Icon icon={Check} size="sm" color="inherit" />
                {card.verdict.result === "PASS" ? "Checked against what really arrived" : "Read how it was graded"}
              </RouterLink>
            )}
            <h1 className="sign" id="hero-title">Which foreign species could turn up in your country next?</h1>
            <p className="lede">Plants, insects, fish, fungi and more cross borders with trade and travel. STOWAWAY learns their routes from 79,621 records and lists the ones most likely to be found in your country next, with where each would come from.</p>
            <form className="hero-pick" onSubmit={(e) => { e.preventDefault(); nav("/dashboard"); }}>
              <div className="hero-pick-field">{places && id != null && <PlacePicker places={places} value={id} onChange={setHome} label="Your country or island" />}</div>
              <Button type="submit" variant="primary" size="lg" label={name ? `Show ${name}'s list` : "Show my list"} />
            </form>
            <p className="small quiet hero-note">Free. No account. It all runs in this browser tab.</p>
          </div>
          <div className="lhero-stage">
            <div className="lhero-globe">
              <Globe
                places={q.places}
                target={q.id}
                routes={q.routes}
                tilt={30}
                label={name ? `A globe turned to ${name}, with the routes species would ride in on${bestRoute ? `, strongest from ${the(bestRoute)}` : ""}. Drag to turn it.` : "A globe of the places in the graph"}
              />
            </div>
            <div className="hero-pip">
              <Pip crate mood="idle" size={124} follow />
              {hello && (
                <div className="pip-bubble">
                  <p><b>Hi, I'm Pip.</b> Beetles like me cross the world hidden in cargo. I'll explain things in plain words as you go.</p>
                  <IconButton className="pip-bubble-close" label="Close Pip's hello" variant="ghost" size="sm" icon={<Icon icon={Close} />} onClick={() => setClosed("hello", true)} />
                </div>
              )}
            </div>
          </div>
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
        <section className="section" aria-labelledby="how-h" id="how">
          <div className="section-head">
            <h2 className="h2" id="how-h">How it works, in plain words</h2>
            <p className="body">Four ideas. You can check each one on the site.</p>
          </div>
          <ol className="plain-steps">
            {steps.map((s, i) => (
              <li key={s.title}>
                <span className="plain-pip" aria-hidden="true"><Pip mood={s.mood} crate={s.crate} size={96} /></span>
                <span className="step-n">Step {i + 1}</span>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="section" aria-labelledby="proof-h" id="proof">
          <div className="split-head">
            <h2 className="h2" id="proof-h">How often it was right before</h2>
            <p className="body">We wrote the test down first, then cut the records at the end of 2000, made lists for {y00 ? y00.places.length : 30} places with nothing after the cut, and counted what was recorded in the next ten years. Each square below is one species named on a list; green ones were recorded.</p>
          </div>
          <div className="proof-grid">
            <div className="proof-panel">
              {y00 ? (
                <div className="per100-row">
                  <PerHundred value={y00.relate.p20} label="Following the routes" caption="STOWAWAY's lists" />
                  <PerHundred value={y00.methods.size.p20} tone="quiet" label="A simple rule" caption="the species found in the most places" />
                  <PerHundred value={y00.chance_per_100} tone="quiet" label="Picking at random" caption="any species not yet there" />
                </div>
              ) : (
                <p className="body">Loading the scorecard</p>
              )}
              {card && <div><Verdict result={card.verdict.result} /></div>}
              <p className="small quiet" style={{ margin: 0 }}>Most names still miss, and we show the misses. <RouterLink to="/scorecard">The full scorecard</RouterLink> has every number and the stress tests.</p>
            </div>
            <HeroBoard />
          </div>
        </section>

        <section className="section" aria-labelledby="do-h">
          <div className="section-head">
            <h2 className="h2" id="do-h">From a question to a plan</h2>
            <p className="body">Pick your place once; every page starts there.</p>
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

        <section className="section" aria-labelledby="words-h">
          <div className="split-head">
            <h2 className="h2" id="words-h">Words we use</h2>
            <p className="body">Six words do most of the work on this site. The app explains each one again where it first appears.</p>
          </div>
          <dl className="words">
            {GLOSSARY.map((k) => (
              <div key={k}>
                <dt>{WORDS[k].word}</dt>
                <dd>{WORDS[k].text}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="section" aria-labelledby="who-h">
          <div className="split-head">
            <h2 className="h2" id="who-h">Who it's for</h2>
            <p className="body">People who can't watch for everything and need a short list they can explain. No account, and nothing leaves your browser.</p>
          </div>
          <div className="tiles">
            {WHO.map(([t, b]) => <div key={t} className="tile"><h3>{t}</h3><p>{b}</p></div>)}
          </div>
        </section>

        <section className="section faq" aria-labelledby="faq-h">
          <div className="section-head"><h2 className="h2" id="faq-h">Questions</h2></div>
          <div className="faq-list">
            {FAQ.map(([qq, a]) => (
              <Collapsible key={qq} trigger={<span className="faq-q">{qq}</span>} isOpen={open === qq} onOpenChange={(o) => setOpen(o ? qq : null)}>
                <p className="faq-a">{a}</p>
              </Collapsible>
            ))}
          </div>
        </section>

        <section className="cta-band" aria-labelledby="close">
          <div className="cta-copy">
            <Pip mood="happy" size={72} />
            <div style={{ display: "grid", gap: 8 }}>
              <h2 className="h2" id="close">See what could reach {name ?? "your country"} next</h2>
              <p className="body">Takes a few seconds. Nothing to sign up for.</p>
            </div>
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
