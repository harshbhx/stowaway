// A short note at the top of an app page: what the page shows and one thing to try, with Pip beside
// it. Closing it is remembered for that page; "Explain this page" brings it back. The words carry
// the meaning, Pip only keeps them company (and goes when Pip is turned off in the sidebar).
import type { ReactNode } from "react";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Close, Help } from "../icons";
import { Pip } from "./Pip";
import type { PipMood } from "./pipSvg";
import { usePipPrefs } from "./prefs";

export function Guide({ id, title, children, mood = "idle", action }: { id: string; title: string; children: ReactNode; mood?: PipMood; action?: ReactNode }) {
  const { isClosed, setClosed } = usePipPrefs();
  if (isClosed(id)) {
    return (
      <button type="button" className="guide-reopen" onClick={() => setClosed(id, false)}>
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
      <IconButton className="guide-close" label="Hide this note" variant="ghost" size="sm" icon={<Icon icon={Close} />} onClick={() => setClosed(id, true)} />
    </aside>
  );
}
