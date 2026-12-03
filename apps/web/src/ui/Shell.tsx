import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { AppShell } from "@astryxdesign/core/AppShell";
import { TopNav, TopNavHeading, TopNavItem } from "@astryxdesign/core/TopNav";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Icon } from "@astryxdesign/core/Icon";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { Island } from "../fx/Island";
import { A } from "./kit";
import { BrandMark } from "./Mark";
import { Github, Moon, Sun } from "./icons";
import { useMode } from "./theme";

export const REPO = "https://github.com/harshbhx/stowaway";

const NAV: [string, string][] = [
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
  const lockup = mode === "dark" ? "/brand/logo/lockup-dark.svg" : "/brand/logo/lockup-light.svg";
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
          <div className="wrap footer-grid">
            <div>
              <img className="brand-logo" src={lockup} alt="STOWAWAY" width={170} height={30} style={{ height: 30, marginBottom: 10 }} />
              <Text type="supporting" color="secondary">Which invasive species reaches your country next? Built for the Relate by Neo4j Hackathon 2026 by Harsh Bhanushali.</Text>
            </div>
            <div>
              <h2>Data</h2>
              <Text type="supporting" color="secondary">
                First records: <A href="https://doi.org/10.5281/zenodo.18759840">FirstRecords v4.0</A> (Seebens and Renard Truong 2026), CC BY 4.0. Present-day evidence and common names: <A href="https://www.gbif.org">GBIF</A>. Map: Natural Earth.
              </Text>
            </div>
            <div>
              <h2>Engine</h2>
              <Text type="supporting" color="secondary"><A href="https://relatedb.ai">Relate</A> 1.5.0, running as WebAssembly in your browser. Nothing you do here leaves this tab.</Text>
            </div>
            <div>
              <h2>Project</h2>
              <Text type="supporting" color="secondary">
                <A href={REPO}>Source</A>, <A href="/docs/">docs</A>, <A href="/scorecard">scorecard</A> and <A href="/docs/limits">limits</A>. Controls from <A href="https://github.com/facebook/astryx">Astryx</A>; motion patterns from <A href="https://reactbits.dev">React Bits</A> and <A href="https://beui.dev">beUI</A>.
              </Text>
            </div>
          </div>
        </div>
      </AppShell>
    </>
  );
}
