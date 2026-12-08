// A short note at the top of an app page: what the page shows and one thing to try, with Pip beside
// it, on Astryx's card. It opens by itself the first time a page is seen; after that it waits folded as
// "Explain this page", so returning visitors reach the content first. Closing it is remembered. The words
// carry the meaning, Pip only keeps them company (and goes when Pip is turned off in the sidebar).
import { useState, type ReactNode } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { StackItem } from "@astryxdesign/core/Stack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { Close, Help } from "../icons";
import { Pip } from "./Pip";
import type { PipMood } from "./pipSvg";
import { isFirstLook, usePipPrefs } from "./prefs";

export function Guide({ id, title, children, mood = "idle", action }: { id: string; title: string; children: ReactNode; mood?: PipMood; action?: ReactNode }) {
  const { isClosed, setClosed } = usePipPrefs();
  const [open, setOpen] = useState(() => isFirstLook(id) && !isClosed(id));
  if (!open) {
    return (
      <div>
        <Button variant="ghost" size="sm" label="Explain this page" icon={<Icon icon={Help} size="sm" />} onClick={() => { setClosed(id, false); setOpen(true); }} />
      </div>
    );
  }
  return (
    <Card variant="muted" padding={4} className="guide-note">
      <aside aria-label={title}>
        <HStack gap={4} vAlign="start">
          <Pip mood={mood} size={56} follow />
          <StackItem size="fill">
            <VStack gap={2}>
              <Text type="body" weight="semibold">{title}</Text>
              <div className="guide-text">{children}</div>
              {action && <HStack gap={2} wrap="wrap">{action}</HStack>}
            </VStack>
          </StackItem>
          <IconButton label="Hide this note" variant="ghost" size="sm" icon={<Icon icon={Close} />} onClick={() => { setClosed(id, true); setOpen(false); }} />
        </HStack>
      </aside>
    </Card>
  );
}
