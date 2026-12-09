// The app's sidebar. From the top: the place switcher (a button with the place, opening a searchable list), the
// views in two quiet groups, then at the foot the graph's status, the secondary links and the small controls.
// On a desktop it folds to an icon rail ("[" does it too, and the choice is remembered); on a phone the same
// structure is the drawer from the top bar's menu button, and the top bar carries a dot while the graph opens.
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Badge } from "@astryxdesign/core/Badge";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Selector } from "@astryxdesign/core/Selector";
import { SideNav, SideNavHeading, SideNavItem, SideNavSection, useSideNavCollapse, useSideNavRenderMode } from "@astryxdesign/core/SideNav";
import { Switch } from "@astryxdesign/core/Switch";
import { Tooltip } from "@astryxdesign/core/Tooltip";
import { Pip } from "../pip/Pip";
import { usePipPrefs } from "../pip/prefs";
import { localShortlist } from "../../agent/shortlist";
import { useHome } from "../../lib/place";
import { BrandMark } from "../Mark";
import { PickerWait } from "../controls";
import { Book, Bookmark, Github, PanelLeft, Shield } from "../icons";
import { ModeButton, REPO } from "../Shell";
import { EngineCard, EngineDot } from "./Progress";
import { SECTIONS } from "./pages";

/* ------------------------------------------------------------------ the rail: folded or not, remembered */
const KEY = "stowaway.side.v1";
const DESKTOP = 768;

function readFolded(): boolean {
  try {
    return localStorage.getItem(KEY) === "folded";
  } catch {
    return false;
  }
}

/** Whether the sidebar is folded to its rail, kept in this browser. "[" toggles it (not while typing). */
function useFolded(): [boolean, (v: boolean) => void] {
  const [folded, setFolded] = useState(readFolded);
  const set = useCallback((v: boolean) => {
    setFolded(v);
    try {
      localStorage.setItem(KEY, v ? "folded" : "open");
    } catch {
      /* storage blocked: it holds for this visit */
    }
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "[" || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || window.innerWidth < DESKTOP) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.closest("[role=dialog],[role=listbox],[role=combobox]"))) return;
      e.preventDefault();
      setFolded((f) => {
        try {
          localStorage.setItem(KEY, f ? "open" : "folded");
        } catch {
          /* as above */
        }
        return !f;
      });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return [folded, set];
}

/* ------------------------------------------------------------------ the pieces */
function SideHeader() {
  const mode = useSideNavRenderMode();
  return <SideNavHeading icon={<BrandMark size={24} />} heading="STOWAWAY" headingHref="/" headerEndContent={mode === "topbar" ? <EngineDot /> : undefined} />;
}

/** The place switcher: the place as a button (a two-letter code, then its name), opening the searchable list. */
function PlaceSwitcher({ onPick }: { onPick: (id: number) => void }) {
  const { id, places } = useHome();
  const { isCollapsed } = useSideNavCollapse();
  const options = useMemo(() => (places ?? []).map((p) => ({ value: String(p.id), label: p.name, description: `${p.subregion}, ${p.records.toLocaleString()} records` })), [places]);
  const iso = useMemo(() => new Map((places ?? []).map((p) => [String(p.id), p.iso2])), [places]);
  if (!places || id == null) return <div className="side-place"><PickerWait label="Your place" /></div>;
  return (
    <div className={`side-place${isCollapsed ? " is-rail" : ""}`}>
      <Selector
        label="Your place"
        isLabelHidden
        variant="secondary"
        presentation="adaptive"
        options={options}
        value={String(id)}
        onChange={(v) => v && onPick(Number(v))}
        hasSearch
        searchPlaceholder="Search 267 places"
        width="100%"
        renderValue={(o) => (
          <span className="place-chip">
            <span className="place-code" data-code={iso.get(String(o.value)) ?? ""} aria-hidden="true" />
            <span className="place-name" title={o.label}>{o.label}</span>
          </span>
        )}
      />
    </div>
  );
}

/** Pip can be turned off here; the page notes keep their words, and each one closes on its own. */
function PipSwitch() {
  const { on, setOn } = usePipPrefs();
  const { isCollapsed } = useSideNavCollapse();
  if (isCollapsed) {
    return (
      <Tooltip placement="end" content={`Pip, the guide: ${on ? "on" : "off"}`}>
        <button type="button" className="side-pip-rail" aria-pressed={on} aria-label="Pip, the guide" onClick={() => setOn(!on)}>
          <Pip size={22} />
        </button>
      </Tooltip>
    );
  }
  return (
    <div className="side-pip">
      <Pip size={24} />
      <Switch size="sm" label="Pip, the guide" labelPosition="start" labelSpacing="spread" width="100%" value={on} onChange={setOn} />
    </div>
  );
}

function FootControls({ folded, setFolded }: { folded: boolean; setFolded: (v: boolean) => void }) {
  const mode = useSideNavRenderMode();
  if (mode === "topbar") return <ModeButton />;
  return (
    <div className={`side-ctl${folded ? " is-rail" : ""}`}>
      {mode === "default" && (
        <Tooltip placement={folded ? "end" : "above"} content={folded ? "Expand sidebar  [" : "Collapse sidebar  ["}>
          <IconButton
            label={folded ? "Expand sidebar" : "Collapse sidebar"}
            aria-keyshortcuts="["
            aria-expanded={!folded}
            variant="ghost"
            size="sm"
            icon={<Icon icon={PanelLeft} />}
            onClick={() => setFolded(!folded)}
          />
        </Tooltip>
      )}
      <span className="side-ctl-gap" aria-hidden="true" />
      <ModeButton />
      <IconButton label="Source on GitHub" variant="ghost" size="sm" icon={<Icon icon={Github} />} href={REPO} />
    </div>
  );
}

/* ------------------------------------------------------------------ the sidebar */
const APP_NAV = SECTIONS.slice(0, 5);

export function AppSidebar() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const { setHome } = useHome();
  const [folded, setFolded] = useFolded();
  // picking a place in the sidebar makes it the visitor's place and drops any place the address carried
  const pickHome = (next: number) => {
    setHome(next);
    const sp = new URLSearchParams(search);
    if (sp.has("place") || sp.has("from")) {
      sp.delete("place");
      sp.delete("from");
      sp.delete("reveal");
      navigate({ pathname, search: sp.toString() }, { replace: true });
    }
  };
  const short = useSyncExternalStore(localShortlist.subscribe, localShortlist.list, localShortlist.list);
  const on = (href: string, match?: string[]) => (match ?? [href]).some((m) => pathname.startsWith(m));
  const item = (n: (typeof SECTIONS)[number]) => <SideNavItem key={n.href} label={n.label} href={n.href} icon={<Icon icon={n.icon} size="sm" />} isSelected={on(n.href, n.match)} />;
  return (
    <SideNav
      className="side"
      collapsible={{ isCollapsed: folded, onCollapsedChange: setFolded, hasButton: false }}
      header={<SideHeader />}
      topContent={<PlaceSwitcher onPick={pickHome} />}
      footer={
        <div className="side-foot">
          <SideFootStatus />
          <div className="side-secondary">
            <PipSwitch />
            <SideNavItem label="For judges" href="/judges" icon={<Icon icon={Shield} size="sm" />} isSelected={false} />
            <SideNavItem label="User guide" href="/docs/guide" icon={<Icon icon={Book} size="sm" />} />
          </div>
        </div>
      }
      footerIcons={<FootControls folded={folded} setFolded={setFolded} />}
    >
      <SideNavSection title="This place">{APP_NAV.slice(0, 3).map(item)}</SideNavSection>
      <SideNavSection title="Explore">
        {APP_NAV.slice(3).map(item)}
        <SideNavItem label="Shortlist" href="/shortlist" icon={<Icon icon={Bookmark} size="sm" />} isSelected={on("/shortlist")} endContent={short.length ? <Badge label={short.length} /> : undefined} />
        <SideNavItem label="Agent's trail" href="/trail" icon={<Icon icon={SECTIONS[6].icon} size="sm" />} isSelected={on("/trail")} />
      </SideNavSection>
    </SideNav>
  );
}

/** The engine card: the first live region on the page, whole while the graph opens, a line after, a dot on the rail. */
function SideFootStatus() {
  const { isCollapsed } = useSideNavCollapse();
  return <EngineCard rail={isCollapsed} />;
}
