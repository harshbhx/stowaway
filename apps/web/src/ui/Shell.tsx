import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { AppShell } from "@astryxdesign/core/AppShell";
import { TopNav, TopNavHeading, TopNavItem } from "@astryxdesign/core/TopNav";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Icon } from "@astryxdesign/core/Icon";
import { HStack } from "@astryxdesign/core/HStack";
import { Island } from "../fx/Island";
import { A } from "./kit";
import { BrandMark, Mark } from "./Mark";
import { Github, Moon, Sun } from "./icons";
import { useMode } from "./theme";

export const REPO = "https://github.com/harshbhx/stowaway";

const NAV: [string, string][] = [
  ["/ask", "Ask"],
  ["/watch", "Watch list"],
  ["/species", "Species"],
  ["/routes", "Routes"],
  ["/scorecard", "Scorecard"],
  ["/engine", "Engine"],
  ["/docs/", "Docs"],
];

export function Shell({ children }: { children: ReactNode }) {
  const { mode, toggle } = useMode();
  const { pathname } = useLocation();
  return (
    <>
      <AppShell
        height="auto"
        variant="wash"
        topNav={
          <TopNav
            label="Main"
            heading={<TopNavHeading logo={<span className="brand"><BrandMark /><span className="wordmark">STOWAWAY</span></span>} logoLabel="STOWAWAY, home" headingHref="/" />}
            startContent={NAV.map(([href, label]) => (
              <TopNavItem key={href} href={href} label={label} isSelected={pathname.startsWith(href)} />
            ))}
            endContent={
              <HStack gap={2} vAlign="center">
                <span className="only-wide"><Island /></span>
                <IconButton label={`Switch to ${mode === "dark" ? "light" : "dark"} mode`} variant="ghost" icon={<Icon icon={mode === "dark" ? Sun : Moon} />} onClick={toggle} />
                <IconButton label="Source on GitHub" variant="ghost" icon={<Icon icon={Github} />} href={REPO} />
              </HStack>
            }
          />
        }
      >
        <div id="content" tabIndex={-1}>{children}</div>
        <div className="footer">
          <div className="wrap">
            <div className="footer-top">
              <div className="footer-lead">
                <span className="brand"><Mark size={40} play="off" /><span className="wordmark">STOWAWAY</span></span>
                <p>Which invasive species reaches your country next? A Relate graph of 79,621 first sightings, graded against the ten years that followed. Built for the Relate by Neo4j Hackathon 2026 by Harsh Bhanushali.</p>
              </div>
              <nav className="footer-cols" aria-label="Footer">
                <div>
                  <h2>Use it</h2>
                  <ul>
                    <li><A href="/ask">Ask the agent</A></li>
                    <li><A href="/watch">Watch list</A></li>
                    <li><A href="/species">Follow one species</A></li>
                    <li><A href="/routes">Routes into a place</A></li>
                    <li><A href="/scorecard">Scorecard</A></li>
                    <li><A href="/engine">Engine room</A></li>
                  </ul>
                </div>
                <div>
                  <h2>Read it</h2>
                  <ul>
                    <li><A href="/docs/quickstart">Quickstart</A></li>
                    <li><A href="/docs/model">How the model works</A></li>
                    <li><A href="/docs/relate">How it uses Relate</A></li>
                    <li><A href="/docs/robustness">Stress tests</A></li>
                    <li><A href="/docs/limits">Limits</A></li>
                  </ul>
                </div>
                <div>
                  <h2>Check it</h2>
                  <ul>
                    <li><A href={REPO}>Source on GitHub</A></li>
                    <li><A href={`${REPO}/blob/main/docs/PREREG.md`}>Pre-registration</A></li>
                    <li><A href={`${REPO}/blob/main/results/FORECASTS.md`}>Sealed forecasts</A></li>
                    <li><A href={`${REPO}/blob/main/docs/REDTEAM.md`}>Red team log</A></li>
                    <li><A href={`${REPO}/blob/main/DESIGN.md`}>Design system</A></li>
                  </ul>
                </div>
              </nav>
            </div>
            <div className="footer-credits">
              <span>First records: <A href="https://doi.org/10.5281/zenodo.18759840">FirstRecords v4.0</A>, CC BY 4.0. Present-day evidence and common names: <A href="https://www.gbif.org">GBIF</A>. Map: Natural Earth.</span>
              <span><A href="https://relatedb.ai">Relate</A> 1.5.0 runs in this tab; nothing you do here leaves it. Controls by <A href="https://github.com/facebook/astryx">Astryx</A>.</span>
            </div>
            <div className="footer-word" data-word="STOWAWAY" aria-hidden="true" />
          </div>
        </div>
      </AppShell>
    </>
  );
}
