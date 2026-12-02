import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { AppShell } from "@astryxdesign/core/AppShell";
import { TopNav, TopNavHeading, TopNavItem } from "@astryxdesign/core/TopNav";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Icon } from "@astryxdesign/core/Icon";
import { HStack } from "@astryxdesign/core/HStack";
import { VStack } from "@astryxdesign/core/VStack";
import { Text } from "@astryxdesign/core/Text";
import { A, EngineChip, Eyebrow } from "./kit";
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
            heading={<TopNavHeading logo={<img className="brand-mark" src={mode === "dark" ? "/brand/logo/mark-dark.svg" : "/brand/logo/mark-light.svg"} alt="" width={28} height={28} />} heading="STOWAWAY" headingHref="/" />}
            startContent={NAV.map(([href, label]) => (
              <TopNavItem key={href} href={href} label={label} isSelected={pathname.startsWith(href)} />
            ))}
            endContent={
              <HStack gap={2} vAlign="center">
                <span className="only-wide"><EngineChip /></span>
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
            <VStack gap={2}>
              <img className="brand-logo" src={lockup} alt="STOWAWAY" width={150} height={23} style={{ height: 23 }} />
              <Text type="supporting" color="secondary">Which invasive species reaches your country next? Built for the Relate by Neo4j Hackathon 2026 by Harsh Bhanushali.</Text>
            </VStack>
            <VStack gap={2}>
              <Eyebrow>Data</Eyebrow>
              <Text type="supporting" color="secondary">
                First records: <A href="https://doi.org/10.5281/zenodo.18759840">FirstRecords v4.0</A> (Seebens and Renard Truong 2026), CC BY 4.0. Present-day evidence and common names: <A href="https://www.gbif.org">GBIF</A>. Map: Natural Earth.
              </Text>
            </VStack>
            <VStack gap={2}>
              <Eyebrow>Engine</Eyebrow>
              <Text type="supporting" color="secondary"><A href="https://relatedb.ai">Relate</A> 1.5.0, running as WebAssembly in your browser. Nothing you do here leaves this tab.</Text>
            </VStack>
            <VStack gap={2}>
              <Eyebrow>Project</Eyebrow>
              <Text type="supporting" color="secondary">
                <A href={REPO}>Source</A> · <A href="/docs/">Docs</A> · <A href="/scorecard">Scorecard</A> · <A href="/docs/limits">Limits</A>
              </Text>
              <Text type="supporting" color="secondary">Interface built with <A href="https://github.com/facebook/astryx">Astryx</A>, Meta's open-source design system.</Text>
            </VStack>
          </div>
        </div>
      </AppShell>
    </>
  );
}
