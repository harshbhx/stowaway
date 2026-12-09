// The start page's way into the agent, under the place picker on the fold: a question box in the shape of the Ask
// page's (ui/agent/PromptBox.tsx), with the visitor's place as a chip it can be changed from, three questions for that
// place, a line saying who will answer, and under it an example answer drawn with a real component (AskExample). A
// question goes straight to Ask with the place (?q= and &place=), where it is answered as soon as the graph is open.
// Nothing here waits for the graph or the network: who answers is asked of the site once the page is idle, and the line
// says both until it knows. "/" jumps to the box. index.html draws the same block before the script arrives (DESIGN.md 7a).
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { ChatComposerInputHandle } from "@astryxdesign/core/Chat";
import { Icon } from "@astryxdesign/core/Icon";
import { Kbd } from "@astryxdesign/core/Kbd";
import { the } from "../../lib/names";
import { useHome } from "../../lib/place";
import { PlacePicker } from "../controls";
import { Pin } from "../icons";
import { Answerer, PromptBox, Suggestions } from "../agent/PromptBox";
import { answerer, askHref, isSlash, siteStatus, starters, type SiteStatus } from "../agent/prompt";
import { AskExample } from "./AskExample";

const NAME = "stowaway.place-name.v1";

/** The visitor's place name from their last visit, so a returning visitor's questions name it from the first frame. */
function lastName(id: number | null): string | null {
  try {
    const v = JSON.parse(localStorage.getItem(NAME) ?? "null") as { id: number; name: string } | null;
    return v && v.id === id ? v.name : null;
  } catch {
    return null;
  }
}

/** After the page has painted and gone quiet: nothing on the fold waits for this. */
const whenIdle = (f: () => void) => (typeof requestIdleCallback === "function" ? requestIdleCallback(f, { timeout: 2000 }) : setTimeout(f, 300));

export function AskBar() {
  const { id, place, places, setHome } = useHome();
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const [site, setSite] = useState<SiteStatus>(null);
  const input = useRef<ChatComposerInputHandle>(null);
  const name = place?.name ?? lastName(id);

  useEffect(() => {
    let live = true;
    whenIdle(() => void siteStatus().then((s) => live && setSite(s)));
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    if (!place) return;
    try {
      localStorage.setItem(NAME, JSON.stringify({ id: place.id, name: place.name }));
    } catch {
      /* storage blocked: the place loads with the page instead */
    }
  }, [place]);
  // "/" from anywhere on the page puts the cursor in the box
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!isSlash(e)) return;
      e.preventDefault();
      input.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const go = (text: string) => {
    if (text.trim()) nav(askHref(text, id));
  };
  const who = answerer(site);
  return (
    <div className="hero-ask">
      <PromptBox
        size="hero"
        value={q}
        onChange={setQ}
        onSubmit={go}
        label="Your question for the agent"
        placeholder={`Ask what could reach ${name ? the(name) : "your country"}, and why`}
        inputRef={input}
        tools={
          places && id != null ? (
            <span className="pplace">
              <PlacePicker places={places} value={id} onChange={setHome} label="Place to ask about" chip />
            </span>
          ) : (
            <span className="pplace-wait"><Icon icon={Pin} size="sm" color="inherit" />{name ?? "Your place"}</span>
          )
        }
      >
        <Suggestions items={starters(name)} onPick={go} label="Questions to start with" />
        <p className="pfoot">
          <Answerer tone={who.tone}>{who.text}</Answerer>
          <span className="pkeys" aria-hidden="true"><Kbd keys="/" /> to ask</span>
        </p>
      </PromptBox>
      <AskExample />
    </div>
  );
}

