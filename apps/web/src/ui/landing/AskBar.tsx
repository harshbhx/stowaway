// The start page's way into the agent, under the place picker on the fold: a question box in the shape of the Ask
// page's (ui/agent/PromptBox.tsx) that follows the place chosen in the picker above it (its placeholder names it) and
// says in its footer who will answer, three questions for that place under it, and an example answer drawn with a real
// component, folded behind one line (AskExample). A question goes straight to Ask with the place (?q= and &place=), where it is
// answered as soon as the graph is open.
// Nothing here waits for the graph or the network: who answers is asked of the site once the page is idle, and the line
// says both until it knows. "/" jumps to the box. index.html draws the same block before the script arrives (DESIGN.md 7a).
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { ChatComposerInputHandle } from "@astryxdesign/core/Chat";
import { Kbd } from "@astryxdesign/core/Kbd";
import { the } from "../../lib/names";
import { useHome } from "../../lib/place";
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

const NARROW = "(max-width: 600px)";

/** True on a phone-width screen, where the placeholder is the short one. */
function useNarrow(): boolean {
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && window.matchMedia(NARROW).matches);
  useEffect(() => {
    const m = window.matchMedia(NARROW);
    const on = () => setNarrow(m.matches);
    m.addEventListener("change", on);
    on();
    return () => m.removeEventListener("change", on);
  }, []);
  return narrow;
}

/** After the page has painted and gone quiet: nothing on the fold waits for this. */
const whenIdle = (f: () => void) => (typeof requestIdleCallback === "function" ? requestIdleCallback(f, { timeout: 2000 }) : setTimeout(f, 300));

export function AskBar() {
  const { id, place } = useHome();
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
  const narrow = useNarrow();
  const where = name ? the(name) : "your country";
  return (
    <div className="hero-ask">
      <PromptBox
        size="hero"
        value={q}
        onChange={setQ}
        onSubmit={go}
        label="Your question for the agent"
        placeholder={narrow ? `Ask about ${where}` : `Ask what could reach ${where}, and why`}
        inputRef={input}
        tools={<Answerer tone={who.tone}>{who.text}</Answerer>}
        actions={<span className="pkeys" aria-hidden="true"><Kbd keys="/" /> to ask</span>}
      >
        <Suggestions items={starters(name)} onPick={go} label="Questions to start with" />
      </PromptBox>
      <AskExample />
    </div>
  );
}

