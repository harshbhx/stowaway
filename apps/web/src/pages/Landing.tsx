// The start page, for anyone, including people who have never thought about foreign species, and the first page a
// judge sees. It tells one story, top to bottom:
//   the question, with the visitor's place already picked and the globe drawing the routes into it (ui/landing/Hero)
//   the proof in human terms: the list the graph made in 2000, and the mosquito Spain recorded in 2004 (CaseStory)
//   the proof counted: the graph against no graph, in 30 places and two test years (WithAndWithout)
//   what invasion scientists said about it, in their words, and what changed because of them (Scientists)
//   the visitor's own list (QuickBoard), and how a species reaches it, drawn from that list (HowItWorks)
//   what other visitors are watching this week, when there is a count (Watching)
//   plain answers, and the way in.
// The machinery (Relate features, the full test) is on the judges' page, the scorecard and the engine room.
import { useEffect, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Collapsible, CollapsibleGroup } from "@astryxdesign/core/Collapsible";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { MetadataList, MetadataListItem } from "@astryxdesign/core/MetadataList";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { useScorecard } from "../lib/data";
import { the } from "../lib/names";
import { useHome } from "../lib/place";
import { usePulse } from "../lib/pulse";
import { WORDS, type WordKey } from "../lib/words";
import { useReveal } from "../fx/reveal";
import { warmAround } from "../lib/warm";
import { Download } from "../ui/icons";
import { A, SiteHead } from "../ui/kit";
import { CaseStory } from "../ui/landing/CaseStory";
import { Hero } from "../ui/landing/Hero";
import { HowItWorks } from "../ui/landing/HowItWorks";
import { Scientists } from "../ui/landing/Scientists";
import { Watching } from "../ui/landing/Watching";
import { WithAndWithout } from "../ui/landing/WithAndWithout";
import { Pip } from "../ui/pip/Pip";
import { QuickBoard, useQuick } from "../ui/QuickBoard";
import "../styles/landing.css";

const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);
const GLOSSARY: WordKey[] = ["foreign", "invasive", "record", "route", "watchlist", "backtest"];

const FAQ: [string, ReactNode][] = [
  ["Do I need to know any science?", "No. The first time you open each page of the app, a short note in plain words says what it shows, and words like route or first record have a small (i) beside them that explains them. Pip, the beetle, keeps you company; you can turn Pip off in the sidebar."],
  ["Is this a prediction?", "It is a ranking of what is most likely to be recorded next, built from the past. Most species on any list will not be recorded within ten years; the list tells you where to look first, not what will happen."],
  ["Will every species on my list cause harm?", "No. A foreign species is not always harmful, and STOWAWAY can't tell which ones will be. It tells you which are most likely to turn up; local experts decide which matter."],
  ["How do you know it works?", "We wrote the test down before running it: cut the records at the end of 1990 and of 2000, make lists with nothing after the cut, and count what really arrived in the next ten years. The lists found about twice as many arrivals as two simple rules, and the same graph with its routes shuffled did no better than the rules. The scorecard shows every number, and the misses."],
  ["Who is it for?", "Plant-protection and biosecurity officers deciding which species to survey for this season, with a reason for each one they can show their team. Port and border inspectors who want to know which species ride in from which trading partners. And farmers, gardeners, teachers and the curious: no science background needed."],
  [
    "What do the words mean?",
    <MetadataList key="words" columns="multi" label={{ position: "top" }}>
      {GLOSSARY.map((k) => (
        <MetadataListItem key={k} label={cap(WORDS[k].word)}>
          <Text color="secondary">{WORDS[k].text}</Text>
        </MetadataListItem>
      ))}
    </MetadataList>,
  ],
  ["Where does the data come from?", "First records from FirstRecords v4.0 (Seebens and colleagues, on Zenodo, CC BY 4.0), and present-day records and common names from GBIF."],
  ["Is anything I do sent anywhere?", "The records, and everything you do with them, stay in this tab: the graph is built and searched here, and your shortlist stays in this browser. Two things are sent. When you open a place's list, the site counts it anonymously, with no cookie and no id, at most once a day per place, and nothing at all if your browser sends Global Privacy Control or Do Not Track. And if you ask Claude, on the Ask page or with Ask Pip, your question goes to Anthropic; on the site's key, answers are kept for 7 days so a repeated question is answered at once. With your own key, it goes straight from your browser to Anthropic."],
  ["Does it cost anything?", "No. There is no account, and asking Claude is free: the site pays for it. It is open source."],
];

/** An address with a #section (the top bar's links, the judges' page) opens at that section. */
function useHashScroll() {
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash) return;
    const el = document.getElementById(decodeURIComponent(hash.slice(1)));
    if (!el) return;
    const t = setTimeout(() => el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }), 60);
    return () => clearTimeout(t);
  }, [hash]);
}

export function Landing() {
  const card = useScorecard();
  const q = useQuick(); // also starts building the graph while the visitor reads
  // once the visitor's own list is live, what the app opens next loads in the background
  useEffect(() => {
    if (q.live && !q.stale) warmAround(q.id);
  }, [q.live, q.stale, q.id]);
  const pulse = usePulse();
  const { id, places } = useHome();
  const name = q.target ? the(q.target.name) : undefined;
  useReveal(".lpage > section, .lpage > .llist");
  useHashScroll();
  const y00 = card?.years["2000"];

  return (
    <>
      <Hero q={q} card={card} pulse={pulse} />

      <div className="wrap page lpage">
        <CaseStory places={y00?.places.length} />
        <WithAndWithout card={card} />
        <Scientists />

        <div className="llist" id="list">
          <QuickBoard q={q} limit={5} />
        </div>

        <HowItWorks q={q} />
        <Watching pulse={pulse} places={places} />

        <section className="lfaq" aria-labelledby="faq-h">
          <SiteHead id="faq-h" title="Questions" />
          <div className="faq-list">
            <CollapsibleGroup hasDividers density="spacious" defaultValue={FAQ[0][0]}>
              {FAQ.map(([qq, a]) => (
                <Collapsible key={qq} value={qq} trigger={<Text type="large" weight="medium">{qq}</Text>}>
                  <div className="faq-a">{typeof a === "string" ? <Text color="secondary">{a}</Text> : a}</div>
                </Collapsible>
              ))}
            </CollapsibleGroup>
          </div>
        </section>

        <section aria-labelledby="close" className="lclose">
          <Card padding={8}>
            <VStack gap={6}>
              <HStack gap={5} vAlign="center">
                <Pip mood="happy" size={72} />
                <VStack gap={2}>
                  <Heading level={2} type="display-2" id="close">See what could reach {name ?? "your country"} next</Heading>
                  <Text color="secondary">Takes a few seconds. Nothing to sign up for.</Text>
                </VStack>
              </HStack>
              <HStack gap={2} wrap="wrap">
                <Button variant="primary" size="lg" label={name && name.length <= 16 ? `Show ${name}'s list` : "Show my list"} href="/dashboard" />
                <Button size="lg" label="Download today's list" icon={<Icon icon={Download} size="sm" />} href={`/watch?place=${id ?? ""}&year=2023&group=all`} />
              </HStack>
              <Text type="supporting">
                Or go straight to <A href="/map">the map of routes</A>, <A href="/ask">ask why a species is on the list</A>, or open <A href="/shortlist">your shortlist</A>.
              </Text>
            </VStack>
          </Card>
        </section>
      </div>
    </>
  );
}
