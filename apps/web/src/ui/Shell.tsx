// The two frames the site stands in. The marketing pages (the start page, the judges' pages) have a clean
// top bar with the links in the centre. The app (overview, map, lists, species, Ask, shortlist) has a sidebar:
// the visitor's place at the top, the views under it, and the graph's status at the bottom.
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { AppShell } from "@astryxdesign/core/AppShell";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { MobileNav } from "@astryxdesign/core/MobileNav";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { SideNav, SideNavHeading, SideNavItem, SideNavSection } from "@astryxdesign/core/SideNav";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { TopNav, TopNavHeading, TopNavItem } from "@astryxdesign/core/TopNav";
import { VStack } from "@astryxdesign/core/VStack";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { Pip } from "./pip/Pip";
import { usePipPrefs } from "./pip/prefs";
import { localShortlist } from "../agent/shortlist";
import { building, useEngine } from "../engine/client";
import { useHome } from "../lib/place";
import { A } from "./kit";
import { BrandMark, Mark } from "./Mark";
import { PlacePicker } from "./controls";
import { Book, Bookmark, Chat, Github, Home, ListIcon, MapIcon, Moon, Search, Shield, Sun, Trail } from "./icons";
import { Companion } from "./pip/Companion";
import { useMode } from "./theme";

export const REPO = "https://github.com/harshbhx/stowaway";

function ModeButton() {
  const { mode, toggle } = useMode();
  return <IconButton label={`Switch to ${mode === "dark" ? "light" : "dark"} mode`} variant="ghost" size="sm" icon={<Icon icon={mode === "dark" ? Sun : Moon} />} onClick={toggle} />;
}

/* ------------------------------------------------------------------ the marketing frame */
const SITE_NAV: [string, string][] = [["/#how", "How it works"], ["/#proof", "Track record"], ["/judges", "For judges"], ["/docs/", "Docs"]];

export function SiteShell() {
  const narrow = useMediaQuery("(max-width: 860px)");
  const tight = useMediaQuery("(max-width: 560px)");
  const [open, setOpen] = useState(false);
  const { pathname, hash } = useLocation();
  useEffect(() => setOpen(false), [pathname, hash]);
  const here = (href: string) => !href.includes("#") && !href.startsWith("/docs") && pathname === href;
  return (
    <div className="site">
      <a className="skip" href="#content">Skip to content</a>
      <header className="site-head">
        <div className="site-bar">
          <TopNav
            label="Main"
            heading={<TopNavHeading logo={<BrandMark size={26} />} heading="STOWAWAY" headingHref="/" />}
            centerContent={narrow ? undefined : SITE_NAV.map(([href, label]) => <TopNavItem key={href} label={label} href={href} isSelected={here(href)} />)}
            endContent={
              <HStack gap={1} vAlign="center">
                <ModeButton />
                {!narrow && <IconButton label="Source on GitHub" variant="ghost" size="sm" icon={<Icon icon={Github} />} href={REPO} />}
                {!tight && <Button variant="primary" size="sm" label="Open the app" href="/dashboard" />}
                {narrow && <IconButton label="Menu" variant="ghost" size="sm" icon={<Icon icon="menu" />} aria-expanded={open} onClick={() => setOpen(true)} />}
              </HStack>
            }
          />
        </div>
      </header>
      {narrow && (
        <MobileNav isOpen={open} onOpenChange={setOpen} label="Site menu" header={<SideNavHeading icon={<BrandMark size={24} />} heading="STOWAWAY" headingHref="/" />}>
          <SideNavSection title="Start">
            <SideNavItem label="Open the app" href="/dashboard" icon={<Icon icon={Home} size="sm" />} />
          </SideNavSection>
          <SideNavSection title="Read">
            {SITE_NAV.map(([href, label]) => <SideNavItem key={href} label={label} href={href} isSelected={here(href)} />)}
            <SideNavItem label="Source on GitHub" href={REPO} icon={<Icon icon={Github} size="sm" />} />
          </SideNavSection>
        </MobileNav>
      )}
      <main id="content" tabIndex={-1}><Outlet /></main>
      <SiteFooter />
      <Companion />
    </div>
  );
}

const FOOTER: [string, [string, string][]][] = [
  ["Use it", [["/dashboard", "Your place"], ["/map", "Map of routes"], ["/watch", "Watch list"], ["/species", "Follow a species"], ["/ask", "Ask the agent"], ["/trail", "The agent's trail"]]],
  ["Understand it", [["/docs/guide", "User guide"], ["/docs/model", "How the model works"], ["/docs/architecture", "Architecture"], ["/docs/limits", "Limits"], ["/docs/agents", "Agents and MCP"]]],
  ["Check it", [["/judges", "For judges"], ["/scorecard", "Scorecard"], ["/engine", "Engine room"], [REPO, "Source on GitHub"], [`${REPO}/blob/main/docs/PREREG.md`, "Pre-registration"]]],
];

function SiteFooter() {
  return (
    <footer className="footer">
      <div className="wrap">
        <div className="footer-top">
          <VStack gap={4}>
            <HStack gap={2} vAlign="center"><Mark size={26} play="off" /><Text weight="semibold">STOWAWAY</Text></HStack>
            <div className="footer-lead"><Text color="secondary">Which foreign species could turn up in your country next? A Relate graph of 79,621 first records, graded against the ten years that followed. Built for the Relate by Neo4j Hackathon 2026 by Harsh Bhanushali.</Text></div>
          </VStack>
          <nav className="footer-cols" aria-label="Footer">
            {FOOTER.map(([title, links]) => (
              <VStack key={title} gap={3}>
                <Text as="h2" type="label" weight="semibold">{title}</Text>
                <VStack as="ul" gap={2} className="footer-list">
                  {links.map(([href, label]) => <li key={href}><A href={href} color="secondary">{label}</A></li>)}
                </VStack>
              </VStack>
            ))}
          </nav>
        </div>
        <div className="footer-credits">
          <Text type="supporting">First records: <A href="https://doi.org/10.5281/zenodo.18759840">FirstRecords v4.0</A>, CC BY 4.0. Present-day evidence and common names: <A href="https://www.gbif.org">GBIF</A>. Maps: Natural Earth.</Text>
          <Text type="supporting"><A href="https://relatedb.ai">Relate</A> 1.5.0 runs in this tab; nothing you do here leaves it.</Text>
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
      <Switch size="sm" label="Pip, the guide" labelPosition="start" labelSpacing="spread" width="100%" value={on} onChange={setOn} />
    </div>
  );
}

function EngineStatus() {
  const { info, stage, error } = useEngine();
  return (
    <Card variant="muted" padding={3}>
      <div role="status" aria-live="polite">
        {error ? (
          <VStack gap={1}>
            <HStack gap={2} vAlign="center"><StatusDot variant="error" label="Error" /><Text weight="semibold">The graph could not start</Text></HStack>
            <Text type="supporting">{error}</Text>
          </VStack>
        ) : !info ? (
          <VStack gap={2}>
            <Text weight="semibold">{building(stage.stage) ? "Preparing the graph" : "Opening the graph"}</Text>
            <Text type="supporting">
              {building(stage.stage)
                ? "First visit only: Relate is building 79,621 records in your browser. Lists already show the sealed forecast."
                : "Starting Relate in this tab and opening the graph your browser keeps."}
            </Text>
            <ProgressBar label={stage.label} value={Math.round(stage.pct * 100)} max={100} />
          </VStack>
        ) : (
          <VStack gap={1}>
            <HStack gap={2} vAlign="center"><StatusDot variant="success" label="Ready" /><Text weight="semibold">Graph ready</Text></HStack>
            <Text type="supporting">Relate {info.version}, {info.records.toLocaleString("en")} first records, in this tab</Text>
          </VStack>
        )}
      </div>
    </Card>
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
      header={<SideNavHeading icon={<BrandMark size={24} />} heading="STOWAWAY" headingHref="/" />}
      topContent={
        <div className="side-place">
          {places && id != null ? <PlacePicker places={places} value={id} onChange={pickHome} label="Your place" /> : <span className="small quiet">Loading places</span>}
        </div>
      }
      footer={
        <div className="side-foot">
          <EngineStatus />
          <PipSwitch />
          <div>
            <SideNavItem size="sm" label="For judges" href="/judges" icon={<Icon icon={Shield} size="sm" />} isSelected={false} />
            <SideNavItem size="sm" label="User guide" href="/docs/guide" icon={<Icon icon={Book} size="sm" />} />
          </div>
        </div>
      }
      footerIcons={<HStack gap={1}><ModeButton /><IconButton label="Source on GitHub" variant="ghost" size="sm" icon={<Icon icon={Github} />} href={REPO} /></HStack>}
    >
      <SideNavSection title="This place">
        {APP_NAV.slice(0, 3).map((n) => <SideNavItem key={n.href} label={n.label} href={n.href} icon={<Icon icon={n.icon} size="sm" />} isSelected={on(n.href, n.match)} />)}
      </SideNavSection>
      <SideNavSection title="Explore">
        {APP_NAV.slice(3).map((n) => <SideNavItem key={n.href} label={n.label} href={n.href} icon={<Icon icon={n.icon} size="sm" />} isSelected={on(n.href, n.match)} />)}
        <SideNavItem label="Shortlist" href="/shortlist" icon={<Icon icon={Bookmark} size="sm" />} isSelected={on("/shortlist")} endContent={short.length ? <Badge label={short.length} /> : undefined} />
        <SideNavItem label="Agent's trail" href="/trail" icon={<Icon icon={Trail} size="sm" />} isSelected={on("/trail")} />
      </SideNavSection>
    </SideNav>
  );
  return (
    <AppShell sideNav={nav} height="fill" contentPadding={0}>
      <div id="content" className="app-main" tabIndex={-1}>{children ?? <Outlet />}</div>
      <Companion />
    </AppShell>
  );
}
