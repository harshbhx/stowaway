// A short note at the top of an app page: what the page shows and one thing to try, with Pip beside
// it. It opens by itself the first time a page is seen; after that it waits folded as "Explain this
// page", so returning visitors reach the content first. Closing it is remembered. The words carry the
// meaning, Pip only keeps them company (and goes when Pip is turned off in the sidebar).
import { useState, type ReactNode } from "react";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Close, Help } from "../icons";
import { Pip } from "./Pip";
import type { PipMood } from "./pipSvg";
import { isFirstLook, usePipPrefs } from "./prefs";

export function Guide({ id, title, children, mood = "idle", action }: { id: string; title: string; children: ReactNode; mood?: PipMood; action?: ReactNode }) {
  const { isClosed, setClosed } = usePipPrefs();
  const [open, setOpen] = useState(() => isFirstLook(id) && !isClosed(id));
  if (!open) {
    return (
      <button type="button" className="guide-reopen" onClick={() => { setClosed(id, false); setOpen(true); }}>
        <Icon icon={Help} size="sm" color="inherit" />
        Explain this page
      </button>
    );
  }
  return (
    <aside className="guide" aria-label={title}>
      <Pip mood={mood} size={64} follow />
      <div className="guide-body">
        <p className="guide-title">{title}</p>
        <div className="guide-text">{children}</div>
        {action && <div className="guide-actions">{action}</div>}
      </div>
      <IconButton className="guide-close" label="Hide this note" variant="ghost" size="sm" icon={<Icon icon={Close} />} onClick={() => { setClosed(id, true); setOpen(false); }} />
    </aside>
  );
}
