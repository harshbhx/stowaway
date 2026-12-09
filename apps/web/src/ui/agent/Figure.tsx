// The frame every visual answer shares (Visuals.tsx, VisualParts.tsx): what it shows and how it was cut, the page that
// shows all of it with the same parameters, and the lookup it was drawn from, which opens that step's card.
import type { ReactNode } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import { ArrowRight } from "../icons";

/** The frame every visual shares: what it shows, the page that shows all of it, and the step it was drawn from. */
export function Figure({ title, meta, href, open, step, tool, onReveal, tools, children, kind }: {
  title: ReactNode; meta?: ReactNode; href?: string | null; open?: string; step: string; tool: string; onReveal?: (step: string) => void; tools?: ReactNode; children: ReactNode; kind: string;
}) {
  return (
    <figure className={`viz viz-${kind}`}>
      <div className="viz-head">
        <div className="viz-titles">
          <span className="viz-title">{title}</span>
          {meta && <span className="viz-meta">{meta}</span>}
        </div>
        <div className="viz-tools">
          {tools}
          {href && open && <Button size="sm" variant="secondary" label={open} href={href} endContent={<Icon icon={ArrowRight} size="sm" />} />}
        </div>
      </div>
      <div className="viz-body">{children}</div>
      <figcaption className="viz-foot">
        {onReveal ? (
          <button type="button" className="viz-src" onClick={() => onReveal(step)}>Drawn from the rows of <code>{tool}</code>, in this tab. Show the lookup</button>
        ) : (
          <span className="viz-src">Drawn from the rows of <code>{tool}</code>, in this tab</span>
        )}
      </figcaption>
    </figure>
  );
}
