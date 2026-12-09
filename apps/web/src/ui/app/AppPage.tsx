// The frame of every app page, built the Astryx way (`astryx docs layout`): a header with the page's
// title, one line of what it shows and its controls; the content region; and, for pages with a selected
// item, a fixed-width detail panel at the end. On a desktop the header stays put while the content and
// the panel scroll on their own. On a phone the whole page scrolls, and the panel opens as a bottom sheet.
import type { ReactNode } from "react";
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
import { ArrowLeft } from "../icons";
import { sectionFor } from "./pages";

/** Below this width the detail panel becomes a bottom sheet and the header scrolls with the page. */
export const NARROW = "(max-width: 1100px)";
export const useNarrow = () => useMediaQuery(NARROW, true);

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
}: {
  title: ReactNode;
  /** A way back, above the title: to the visitor's own place when a page shows another */
  back?: { label: string; href?: string; onClick?: () => void };
  description?: ReactNode;
  /** Buttons at the end of the title row: what you can do with the whole page */
  actions?: ReactNode;
  /** What the page is steered with: year, group, place */
  controls?: ReactNode;
  children: ReactNode;
  panel?: DetailPanel;
}) {
  const isNarrow = useNarrow();
  const section = sectionFor(useLocation().pathname);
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
                section && <span className="page-kind"><Icon icon={section.icon} size="sm" color="inherit" />{section.label}</span>
              )}
              <div className="page-title"><Heading level={1}>{title}</Heading></div>
              {description && <Text type="body" color="secondary">{description}</Text>}
            </VStack>
          </StackItem>
          {actions && <HStack gap={2} wrap={isNarrow ? "wrap" : "nowrap"}>{actions}</HStack>}
        </HStack>
        {controls}
      </VStack>
    </LayoutHeader>
  );
  return (
    <div className="app-page-frame">
      <Layout
        height={isNarrow ? "auto" : "fill"}
        header={header}
        content={
          <LayoutContent padding={0} label="Page content" isScrollable={!isNarrow}>
            {children}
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
            <LayoutPanel width={420} hasDivider padding={4} isScrollable label={panel.label}>
              {panel.content}
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
