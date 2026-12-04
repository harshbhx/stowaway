// The two frames the site stands in. The marketing pages (the start page, the judges' pages) have a clean
// top bar with the links in the centre. The app (overview, map, lists, species, Ask, shortlist) has a sidebar:
// the visitor's place at the top, the views under it, and the graph's status at the bottom.
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { Link as RouterLink, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { AppShell } from "@astryxdesign/core/AppShell";
import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Switch } from "@astryxdesign/core/Switch";
import { Pip } from "./pip/Pip";
import { usePipPrefs } from "./pip/prefs";
import { Icon } from "@astryxdesign/core/Icon";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { SideNav, SideNavItem, SideNavSection } from "@astryxdesign/core/SideNav";
import { localShortlist } from "../agent/shortlist";
import { useEngine } from "../engine/client";
import { useHome } from "../lib/place";
import { A } from "./kit";
import { BrandMark, Mark } from "./Mark";
import { PlacePicker } from "./controls";
import { Book, Bookmark, Chat, Github, Home, ListIcon, MapIcon, Moon, Search, Shield, Sun } from "./icons";
import { useMode } from "./theme";

export const REPO = "https://github.com/harshbhx/stowaway";

function Brand({ size = 26 }: { size?: number }) {
  return <span className="brand"><BrandMark size={size} /><span className="wordmark">STOWAWAY</span></span>;
}

function ModeButton() {
  const { mode, toggle } = useMode();
  return <IconButton label={`Switch to ${mode === "dark" ? "light" : "dark"} mode`} variant="ghost" size="sm" icon={<Icon icon={mode === "dark" ? Sun : Moon} />} onClick={toggle} />;
}

/* ------------------------------------------------------------------ the marketing frame */
const SITE_NAV: [string, string][] = [["/#how", "How it works"], ["/#proof", "Track record"], ["/judges", "For judges"], ["/docs/", "Docs"]];

export function SiteShell() {
  const [open, setOpen] = useState(false);
  const { pathname, hash } = useLocation();
  useEffect(() => setOpen(false), [pathname, hash]);
  return (
    <div className="site">
      <a className="skip" href="#content">Skip to content</a>
      <header className="site-head">
        <div className="site-bar">
          <RouterLink to="/" className="site-brand" aria-label="STOWAWAY, home"><Brand /></RouterLink>
          <nav className="site-nav" aria-label="Main" data-open={open}>
            <RouterLink className="menu-only" to="/dashboard">Open the app</RouterLink>
            {SITE_NAV.map(([href, label]) =>
              href.startsWith("/docs") ? <a key={href} href={href}>{label}</a>
              : href.includes("#") ? <RouterLink key={href} to={href}>{label}</RouterLink>
              : <NavLink key={href} to={href} end className={({ isActive }) => (isActive ? "on" : undefined)}>{label}</NavLink>,
            )}
          </nav>
          <div className="site-end">
            <ModeButton />
            <IconButton label="Source on GitHub" variant="ghost" size="sm" icon={<Icon icon={Github} />} href={REPO} />
            <span className="open-app"><Button variant="primary" size="sm" label="Open the app" href="/dashboard" /></span>
            <button type="button" className="site-menu" aria-expanded={open} aria-label="Menu" onClick={() => setOpen(!open)}><i /><i /></button>
          </div>
        </div>
      </header>
      <main id="content" tabIndex={-1}><Outlet /></main>
      <SiteFooter />
    </div>
  );
}

function SiteFooter() {
  return (
    <footer className="footer">
      <div className="wrap">
        <div className="footer-top">
          <div className="footer-lead">
            <span className="brand"><Mark size={26} play="off" /><span className="wordmark">STOWAWAY</span></span>
            <p>Which foreign species could turn up in your country next? A Relate graph of 79,621 first records, graded against the ten years that followed. Built for the Relate by Neo4j Hackathon 2026 by Harsh Bhanushali.</p>
          </div>
          <nav className="footer-cols" aria-label="Footer">
            <div>
              <h2>Use it</h2>
              <ul>
                <li><A href="/dashboard">Your place</A></li>
                <li><A href="/map">Map of routes</A></li>
                <li><A href="/watch">Watch list</A></li>
                <li><A href="/species">Follow a species</A></li>
                <li><A href="/ask">Ask the agent</A></li>
              </ul>
            </div>
            <div>
              <h2>Understand it</h2>
              <ul>
                <li><A href="/docs/guide">User guide</A></li>
                <li><A href="/docs/model">How the model works</A></li>
                <li><A href="/docs/architecture">Architecture</A></li>
                <li><A href="/docs/limits">Limits</A></li>
                <li><A href="/docs/agents">Agents and MCP</A></li>
              </ul>
            </div>
            <div>
              <h2>Check it</h2>
              <ul>
                <li><A href="/judges">For judges</A></li>
                <li><A href="/scorecard">Scorecard</A></li>
                <li><A href="/engine">Engine room</A></li>
                <li><A href={REPO}>Source on GitHub</A></li>
                <li><A href={`${REPO}/blob/main/docs/PREREG.md`}>Pre-registration</A></li>
              </ul>
            </div>
          </nav>
        </div>
        <div className="footer-credits">
          <span>First records: <A href="https://doi.org/10.5281/zenodo.18759840">FirstRecords v4.0</A>, CC BY 4.0. Present-day evidence and common names: <A href="https://www.gbif.org">GBIF</A>. Maps: Natural Earth.</span>
          <span><A href="https://relatedb.ai">Relate</A> 1.5.0 runs in this tab; nothing you do here leaves it.</span>
        </div>
      </div>
    </footer>
  );
}

/* ------------------------------------------------------------------ the app frame */
/** Pip can be turned off here; the page notes keep their words, and each one closes on its own. */
function PipSwitch() {
  const { on, setOn } = usePipPrefs();
  return (
    <div className="side-pip">
      <Pip size={28} />
      <Switch size="sm" label="Pip, the guide" value={on} onChange={setOn} />
    </div>
  );
}

function EngineStatus() {
  const { info, stage, error } = useEngine();
  if (error) return <div className="engine-card bad" role="status"><b>The graph could not start</b><span>{error}</span></div>;
  if (!info)
    return (
      <div className="engine-card" role="status" aria-live="polite">
        <b>Preparing the graph</b>
        <span>First visit only: Relate is building 79,621 records in your browser. Lists already show the sealed forecast.</span>
        <ProgressBar label={stage.label} value={Math.round(stage.pct * 100)} max={100} />
      </div>
    );
  return (
    <div className="engine-card ok" role="status">
      <span className="row"><i className="dot" aria-hidden="true" /><b>Graph ready</b></span>
      <span>Relate {info.version}, {info.nodes.toLocaleString()} nodes, in this tab</span>
    </div>
  );
}

const APP_NAV: { href: string; label: string; icon: typeof Home; match?: string[] }[] = [
  { href: "/dashboard", label: "Overview", icon: Home },
  { href: "/map", label: "Map of routes", icon: MapIcon, match: ["/map", "/routes"] },
  { href: "/watch", label: "Watch list", icon: ListIcon },
  { href: "/species", label: "Follow a species", icon: Search },
  { href: "/ask", label: "Ask the agent", icon: Chat },
];

export function AppFrame({ children }: { children?: ReactNode }) {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const { id, places, setHome } = useHome();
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
  const nav = (
    <SideNav
      header={<RouterLink to="/" className="side-brand" aria-label="STOWAWAY, home"><Brand size={24} /></RouterLink>}
      topContent={
        <div className="side-place">
          {places && id != null ? <PlacePicker places={places} value={id} onChange={pickHome} label="Your place" /> : <span className="small quiet">Loading places</span>}
        </div>
      }
      footer={
        <div className="side-foot">
          <EngineStatus />
          <PipSwitch />
          <div className="side-links">
            <RouterLink to="/judges"><Icon icon={Shield} size="sm" />For judges</RouterLink>
            <a href="/docs/guide"><Icon icon={Book} size="sm" />User guide</a>
          </div>
        </div>
      }
      footerIcons={<div className="side-icons"><ModeButton /><IconButton label="Source on GitHub" variant="ghost" size="sm" icon={<Icon icon={Github} />} href={REPO} /></div>}
    >
      <SideNavSection title="This place">
        {APP_NAV.slice(0, 3).map((n) => <SideNavItem key={n.href} label={n.label} href={n.href} icon={<Icon icon={n.icon} size="sm" />} isSelected={on(n.href, n.match)} />)}
      </SideNavSection>
      <SideNavSection title="Explore">
        {APP_NAV.slice(3).map((n) => <SideNavItem key={n.href} label={n.label} href={n.href} icon={<Icon icon={n.icon} size="sm" />} isSelected={on(n.href, n.match)} />)}
        <SideNavItem label="Shortlist" href="/shortlist" icon={<Icon icon={Bookmark} size="sm" />} isSelected={on("/shortlist")} endContent={short.length ? <span className="count">{short.length}</span> : undefined} />
      </SideNavSection>
    </SideNav>
  );
  return (
    <AppShell sideNav={nav} variant="wash" height="fill" contentPadding={0}>
      <div id="content" className="app-main" tabIndex={-1}>{children ?? <Outlet />}</div>
    </AppShell>
  );
}
