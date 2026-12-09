// Pip in the corner of every app page: alive (it breathes, looks around, follows the pointer), says what each
// page is for the first time it opens in a visit, names the agent's lookups while they run, and opens the Ask
// Pip drawer. Select a word anywhere and an "Ask Pip" button appears beside it. What Pip says is in the
// page's own text too, so the bubble is hidden from screen readers; the button and the drawer are not.
// With Pip turned off in the sidebar, a plain "Explain" button stays.
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useLocation } from "react-router-dom";
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Help } from "../icons";
import { engine } from "../../engine/client";
import { useOpening, useTween } from "../app/Progress";
import { ExplainDrawer } from "./ExplainDrawer";
import { Pip } from "./Pip";
import { usePipPrefs } from "./prefs";
import { GREETINGS, lineFor, pip, TIPS, usePip } from "./voice";

const SAID = "stowaway.pip.said";
const phone = () => matchMedia("(max-width: 720px)").matches;
const graphOpening = () => !engine.info && !engine.error && engine.stage.pct > 0;
const MIN = 2;
const MAX = 80;

/** Lines already said in this visit, so a page greets once per visit, not on every return. */
function said(id: string): boolean {
  try {
    const all = JSON.parse(sessionStorage.getItem(SAID) ?? "[]") as string[];
    if (all.includes(id)) return true;
    sessionStorage.setItem(SAID, JSON.stringify([...all, id]));
  } catch {
    // storage refused: greet anyway
  }
  return false;
}

interface Picked {
  text: string;
  x: number;
  y: number;
  below: boolean;
}

/** The words the visitor has selected on the page, and where, if they are worth explaining. */
function picked(): Picked | null {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || sel.rangeCount === 0) return null;
  const text = sel.toString().replace(/\s+/g, " ").trim();
  if (text.length < MIN || text.length > MAX) return null;
  const node = sel.anchorNode instanceof Element ? sel.anchorNode : sel.anchorNode?.parentElement;
  if (!node || node.closest("input, textarea, [contenteditable], .explain, .pip-companion, pre, code")) return null;
  const r = sel.getRangeAt(0).getBoundingClientRect();
  if (!r.width && !r.height) return null;
  // on a touch screen the phone's own copy menu sits above the words, so the button goes below them
  const below = window.matchMedia("(pointer: coarse)").matches || r.top < 64;
  return { text, x: Math.min(Math.max(r.left + r.width / 2, 72), window.innerWidth - 72), y: below ? r.bottom + 8 : r.top - 8, below };
}

function AskSelection() {
  const [p, setP] = useState<Picked | null>(null);
  useEffect(() => {
    let raf = 0;
    const check = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setP(picked()));
    };
    document.addEventListener("selectionchange", check);
    window.addEventListener("scroll", check, true);
    window.addEventListener("resize", check);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("selectionchange", check);
      window.removeEventListener("scroll", check, true);
      window.removeEventListener("resize", check);
    };
  }, []);
  if (!p) return null;
  return (
    // pressing the button must not clear the selection before the click lands
    <div className={p.below ? "pip-select is-below" : "pip-select"} style={{ left: p.x, top: p.y }} onMouseDown={(e) => e.preventDefault()}>
      <Button
        size="sm"
        variant="primary"
        label="Ask Pip"
        tooltip={`What does "${p.text}" mean?`}
        onClick={() => {
          pip.explain(`What does "${p.text}" mean?`);
          window.getSelection()?.removeAllRanges();
          setP(null);
        }}
      />
    </div>
  );
}

/** The keyboard route to Ask Pip: Alt+Shift+A asks about the words selected on the page, or opens the drawer when none are. */
const SHORTCUT = "Alt+Shift+A";
function useShortcut() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && e.code === "KeyA") {
        e.preventDefault();
        const p = picked();
        if (p) {
          pip.explain(`What does "${p.text}" mean?`);
          window.getSelection()?.removeAllRanges();
        } else pip.open();
      } else if (e.key === "Escape" && pip.get().line && !pip.get().open) {
        // the bubble can be sent away without a mouse
        pip.hush();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
}

/** On a phone, Pip steps aside while the visitor scrolls down to read, and comes back when they scroll up. */
function useTucked(): boolean {
  const [tucked, setTucked] = useState(false);
  useEffect(() => {
    const narrow = window.matchMedia("(max-width: 720px)");
    const last = new WeakMap<object, number>();
    const onScroll = (e: Event) => {
      if (!narrow.matches) return;
      const el = e.target instanceof Element ? e.target : document.scrollingElement;
      if (!el || el.closest?.(".explain")) return;
      const top = el.scrollTop;
      const dy = top - (last.get(el) ?? top);
      last.set(el, top);
      if (dy > 6 && top > 80) setTucked(true);
      else if (dy < -6 || top <= 80) setTucked(false);
    };
    window.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => window.removeEventListener("scroll", onScroll, { capture: true });
  }, []);
  return tucked;
}

export function Companion() {
  const { pathname } = useLocation();
  const { on } = usePipPrefs();
  const { line, mood, open, busy } = usePip();
  // while the graph opens for the first time, a ring round Pip fills with it (on a phone, the only sign of it)
  const opening = useOpening();
  const ring = useTween(opening == null ? 100 : opening * 100);
  const [shown, setShown] = useState(false);
  const tucked = useTucked();
  useShortcut();
  const idle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // a page says what it is for once per visit, a moment after it opens; a tip follows if the visitor lingers
  useEffect(() => {
    if (!on) return;
    const hello = lineFor(GREETINGS, pathname);
    const tip = lineFor(TIPS, pathname);
    // on a phone, while the first-visit loader fills the screen, Pip keeps quiet: its bubble would cover the progress
    const a = hello ? setTimeout(() => !(phone() && graphOpening()) && !said(`hello:${pathname}`) && !pip.get().open && pip.say(hello, "happy", 8000), 900) : undefined;
    idle.current = tip ? setTimeout(() => !pip.get().line && !pip.get().open && !said(`tip:${pathname}`) && pip.say(tip, "curious", 9000), 45000) : undefined;
    return () => {
      clearTimeout(a);
      clearTimeout(idle.current);
      pip.hush();
    };
  }, [on, pathname]);

  // the bubble fades in a frame after its line changes, so each new line is seen arriving
  useEffect(() => {
    setShown(false);
    if (!line) return;
    const r = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(r);
  }, [line?.id]);

  const where = pathname === "/ask" || pathname.startsWith("/ask/") ? " on-ask" : "";
  return (
    <>
      <div className={`pip-companion${where}${open ? " is-open" : ""}${tucked && !line && !busy ? " is-tucked" : ""}`}>
        {on && line && (
          <div className={shown ? "pip-say is-shown" : "pip-say"} aria-hidden="true">
            {line.text}
          </div>
        )}
        {on ? (
          <button type="button" className={`pip-launch${busy ? " is-busy" : ""}${opening != null ? " is-opening" : ""}`} style={opening != null ? ({ "--p": ring / 100 } as CSSProperties) : undefined} aria-label="Ask Pip what something means" aria-keyshortcuts={SHORTCUT} title={`Ask Pip (${SHORTCUT})`} aria-expanded={open} onClick={() => (open ? pip.close() : pip.open())}>
            <Pip mood={line?.mood ?? mood} size={56} follow className={busy ? "pip-alive pip-busy" : "pip-alive"} />
          </button>
        ) : (
          <IconButton label="Explain something on this page" variant="secondary" icon={<Icon icon={Help} />} onClick={() => (open ? pip.close() : pip.open())} />
        )}
      </div>
      <AskSelection />
      <ExplainDrawer />
    </>
  );
}
