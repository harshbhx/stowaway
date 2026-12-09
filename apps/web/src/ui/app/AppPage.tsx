// The frame of every app page, built the Astryx way (`astryx docs layout`): a header with the page's
// title, one line of what it shows and its controls; the content region; and, for pages with a selected
// item, a fixed-width detail panel at the end. On a desktop the header stays put while the content and
// the panel scroll on their own. On a phone the whole page scrolls, and the panel opens as a bottom sheet.
// While a page fetches a new answer (another place, year or group) it keeps the last one on screen, dimmed a
// little and marked busy (`busy`); coming back to a page puts it where it was scrolled.
import { createContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { BottomSheet } from "@astryxdesign/core/BottomSheet";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { Icon } from "@astryxdesign/core/Icon";
import { Link } from "@astryxdesign/core/Link";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { Layout, LayoutContent, LayoutHeader, LayoutPanel } from "@astryxdesign/core/Layout";
import { HStack } from "@astryxdesign/core/HStack";
import { StackItem } from "@astryxdesign/core/Stack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { ArrowLeft, Check } from "../icons";
import { PageContext, type ContextItem } from "../kit";
import { sectionFor } from "./pages";
import { useScrollMemory } from "./scroll";

/** Below this width the detail panel becomes a bottom sheet and the header scrolls with the page. */
export const NARROW = "(max-width: 1100px)";
export const useNarrow = () => useMediaQuery(NARROW, true);

/** Pages opened in this visit. The first time a page opens it arrives (a fade, figures that count up, bars that
 *  grow: DESIGN.md section 7); opened again, it is simply there, so coming back never looks like loading again. */
const opened = new Set<string>();
/** True inside a page that has been opened before in this visit: its figures show their value without counting. */
export const OpenedBefore = createContext(false);

export interface DetailPanel {
  /** What the panel holds, for its landmark and the sheet's name: "Details for the Asian tiger mosquito" */
  label: string;
  content: ReactNode;
  /** On a phone, whether the sheet is open, and how to close it */
  isOpen: boolean;
  onClose: () => void;
  /** On a phone, show the panel under the content instead of in a sheet (for panels that are a list, not a detail) */
  inlineOnNarrow?: boolean;
}

export function AppPage({
  title,
  description,
  actions,
  controls,
  children,
  panel,
  back,
  busy,
  source,
  context,
}: {
  title: ReactNode;
  /** A way back, above the title: to the visitor's own place when a page shows another */
  back?: { label: string; href?: string; onClick?: () => void };
  description?: ReactNode;
  /** Where and when the page's answer is about, as short facts under the description: the place, the year the
   *  records run to, the scope (ui/kit.tsx PageContext) */
  context?: (ContextItem | null | false | undefined)[];
  /** Buttons at the end of the title row: what you can do with the whole page */
  actions?: ReactNode;
  /** What the page is steered with: year, group, place */
  controls?: ReactNode;
  children: ReactNode;
  panel?: DetailPanel;
  /** The page is fetching a new answer and shows the last one meanwhile: true, or a few words on what is coming
   *  ("Opening Germany"), said quietly beside the section's name */
  busy?: boolean | string;
  /** where the answer on screen comes from, when it isn't simply the tab's graph: computed ahead of time by Relate
   *  and not yet checked here (said plainly), or checked live in this tab (lib/verify.ts) */
  source?: "precomputed" | "verified" | null;
}) {
  const isNarrow = useNarrow();
  const location = useLocation();
  const section = sectionFor(location.pathname);
  const content = useRef<HTMLDivElement>(null);
  useScrollMemory(location.key, content, isNarrow);
  const [again] = useState(() => opened.has(location.pathname));
  useEffect(() => {
    opened.add(location.pathname);
  }, [location.pathname]);
  const header = (
    <LayoutHeader hasDivider padding={4} label="Page header" className="page-top">
      <VStack gap={4}>
        <HStack gap={3} vAlign="start" wrap={isNarrow ? "wrap" : "nowrap"}>
          <StackItem size="fill">
            <VStack gap={1}>
              {back ? (
                <Link href={back.href} onClick={back.onClick} color="secondary">
                  <HStack gap={1} vAlign="center"><Icon icon={ArrowLeft} size="sm" color="inherit" />{back.label}</HStack>
                </Link>
              ) : (
                section && (
                  <span className="page-kind">
                    <Icon icon={section.icon} size="sm" color="inherit" />{section.label}
                    {typeof busy === "string" ? (
                      <span className="page-busy" role="status">{busy}</span>
                    ) : source === "precomputed" ? (
                      <span className="page-source">Computed by Relate from the same queries; your tab is opening its own copy</span>
                    ) : source === "verified" ? (
                      <span className="page-source is-checked" role="status"><Icon icon={Check} size="sm" color="inherit" />Verified live in your tab</span>
                    ) : null}
                  </span>
                )
              )}
              <div className="page-title"><Heading level={1}>{title}</Heading></div>
              {description && <Text type="body" color="secondary">{description}</Text>}
              {context && <PageContext items={context} />}
            </VStack>
          </StackItem>
          {actions && <HStack gap={2} wrap={isNarrow ? "wrap" : "nowrap"}>{actions}</HStack>}
        </HStack>
        {controls}
      </VStack>
    </LayoutHeader>
  );
  return (
    <OpenedBefore.Provider value={again}>
    <div className="app-page-frame" data-busy={busy ? "" : undefined} data-again={again ? "" : undefined}>
      <Layout
        height={isNarrow ? "auto" : "fill"}
        header={header}
        content={
          <LayoutContent ref={content} className="page-body" padding={0} label="Page content" isScrollable={!isNarrow} aria-busy={busy ? true : undefined}>
            {children}
            <div className="pip-clearance" aria-hidden="true" />
            {isNarrow && panel?.inlineOnNarrow && <div className="panel-inline">{panel.content}</div>}
            {isNarrow && panel && !panel.inlineOnNarrow && (
              <BottomSheet label={panel.label} isOpen={panel.isOpen} onOpenChange={(open) => !open && panel.onClose()} height="tall" padding={4}>
                <div className="sheet-close"><Button size="sm" variant="secondary" label="Close" onClick={panel.onClose} /></div>
                {panel.content}
              </BottomSheet>
            )}
          </LayoutContent>
        }
        end={
          !isNarrow && panel ? (
            <LayoutPanel className="page-body" width={420} hasDivider padding={4} isScrollable label={panel.label} aria-busy={busy ? true : undefined}>
              {panel.content}
              <div className="pip-clearance" aria-hidden="true" />
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
    </OpenedBefore.Provider>
  );
}
