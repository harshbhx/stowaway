// The start page's fold: the question, the visitor's place already picked, one action, and the globe rising from the
// foot of the screen with the routes into that place drawn on it. Pip sits on the globe's rim and says hello once; a
// live line says how many lists visitors opened this week, only when there is a count to give.
// index.html draws this same layout before the script arrives (DESIGN.md section 7a): change one, change the other.
import { Link as RouterLink, useNavigate } from "react-router-dom";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Text } from "@astryxdesign/core/Text";
import type { Scorecard } from "../../lib/data";
import { the } from "../../lib/names";
import { useHome } from "../../lib/place";
import type { Pulse } from "../../lib/pulse";
import { PickerWait, PlacePicker } from "../controls";
import { Globe } from "../Globe";
import { AskBar } from "./AskBar";
import { Check, Close } from "../icons";
import { Pip } from "../pip/Pip";
import { usePipPrefs } from "../pip/prefs";
import type { Quick } from "../QuickBoard";

export function Hero({ q, card, pulse }: { q: Quick; card: Scorecard | null; pulse: Pulse | null }) {
  const { id, places, setHome } = useHome();
  const nav = useNavigate();
  const { on: pipOn, isClosed, setClosed } = usePipPrefs();
  const name = q.target ? the(q.target.name) : undefined;
  // a long name makes a long button: past a short name it is the visitor's list, and the picker says whose
  const cta = name && name.length <= 16 ? `Show ${name}'s list` : "Show my list";
  const best = q.routes[0] ? places?.find((p) => p.id === q.routes[0].from)?.name : undefined;
  const hello = pipOn && !isClosed("hello");

  return (
    <section className="lhero" aria-labelledby="hero-title">
      <div className="wrap lhero-copy">
        {card ? (
          <RouterLink className="hero-proof" to="/#story">
            <Icon icon={Check} size="sm" color="inherit" />
            {card.verdict.result === "PASS" ? "Checked against what really arrived" : "Read how it was graded"}
          </RouterLink>
        ) : (
          <span className="hero-proof is-wait" aria-hidden="true" />
        )}
        <Heading level={1} type="display-1" id="hero-title">Which foreign species could turn up in your country next?</Heading>
        <div className="lede">
          <Text type="large" color="secondary" weight="normal">STOWAWAY learns the routes species travel from 79,621 first records, and lists the ones most likely to be found there next.</Text>
        </div>
        <form className="hero-pick" onSubmit={(e) => { e.preventDefault(); nav("/dashboard"); }}>
          <div className="hero-pick-field">{places && id != null ? <PlacePicker places={places} value={id} onChange={setHome} label="Your country or island" /> : <PickerWait label="Your country or island" />}</div>
          <Button type="submit" variant="primary" size="lg" label={cta} />
        </form>
        <AskBar />
        <Text type="supporting">Free. No account. The graph runs in this browser tab.</Text>
      </div>

      <div className="lhero-stage">
        <div className="lhero-globe">
          <Globe
            horizon
            places={q.places}
            target={q.id}
            routes={q.routes}
            tilt={52}
            label={name ? `A globe turned to ${name}, with the routes species would ride in on${best ? `, strongest from ${the(best)}` : ""}. Drag to turn it.` : "A globe of the places in the graph"}
          />
        </div>
        <div className="hero-pip">
          <Pip crate mood="idle" size={112} follow />
          {hello && (
            <div className="pip-bubble">
              <p><b>Hi, I'm Pip.</b> Beetles like me cross the world hidden in cargo. I'll explain things in plain words as you go.</p>
              <IconButton className="pip-bubble-close" label="Close Pip's hello" variant="ghost" size="sm" icon={<Icon icon={Close} />} onClick={() => setClosed("hello", true)} />
            </div>
          )}
        </div>
        <PulseLine pulse={pulse} />
      </div>
    </section>
  );
}

/** This week's count of opened lists, from the site's anonymous pulse (lib/pulse.ts). Nothing at all while it loads,
 *  when there is no pulse (offline, no Worker) or when the count is zero: never a number we don't have. */
function PulseLine({ pulse }: { pulse: Pulse | null }) {
  if (!pulse || !(pulse.lists > 0)) return null;
  return (
    <div className="hero-pulse">
      <span className="hero-pulse-dot" aria-hidden="true" />
      <span className="hero-pulse-text">
        <Text type="supporting" color="primary" weight="medium">{pulse.lists.toLocaleString("en")} {pulse.lists === 1 ? "list" : "lists"} opened by visitors this week</Text>
        <Text type="supporting">Counted anonymously: no cookie, no id.</Text>
      </span>
    </div>
  );
}
