// The question box, one design for the start page (size "hero") and the foot of Ask (size "dock"): Astryx's chat
// composer, whose input grows with the question (Enter asks, Shift+Enter starts a new line) and whose round button
// sends once there is something to send and stops an answer while one is being written. Around it, the same parts on
// both pages: suggested questions as chips, and one line under the box saying who answers.
// The look (one surface catching the light, a calm accent ring on focus) is styles/prompt.css.
import type { ReactNode, Ref } from "react";
import { ChatComposer, ChatComposerInput, ChatSendButton, type ChatComposerInputHandle } from "@astryxdesign/core/Chat";
import { Icon } from "@astryxdesign/core/Icon";
import { ArrowRight } from "../icons";
import "../../styles/prompt.css";

export interface PromptBoxProps {
  size: "hero" | "dock";
  value: string;
  onChange: (v: string) => void;
  onSubmit: (v: string) => void;
  onStop?: () => void;
  /** an answer is being written: the button stops it */
  busy?: boolean;
  disabled?: boolean;
  /** the input's accessible name */
  label: string;
  placeholder: string;
  inputRef?: Ref<ChatComposerInputHandle>;
  /** above the input, inside the box: the visitor's own key, when it is the one in use */
  drawer?: ReactNode;
  /** the box's footer, at the start: who answers, the place */
  tools?: ReactNode;
  /** the box's footer, before the send button */
  actions?: ReactNode;
  /** under the box: suggestions, then the line saying who answers */
  children?: ReactNode;
}

export function PromptBox(p: PromptBoxProps) {
  return (
    <div className={`pbox pbox-${p.size}${p.busy ? " is-busy" : ""}`}>
      <ChatComposer
        value={p.value}
        onChange={p.onChange}
        onSubmit={p.onSubmit}
        onStop={p.onStop}
        isStopShown={!!p.busy}
        isDisabled={!!p.disabled}
        placeholder={p.placeholder}
        density={p.size === "hero" ? "spacious" : "balanced"}
        drawer={p.drawer}
        input={<ChatComposerInput handleRef={p.inputRef} label={p.label} value={p.value} onChange={p.onChange} onSubmit={p.onSubmit} isDisabled={p.disabled} placeholder={p.placeholder} maxRows={p.size === "hero" ? 5 : 6} hasHistory={p.size === "dock"} />}
        footerActions={p.tools}
        sendActions={p.actions}
        sendButton={<ChatSendButton className="pbox-send" />}
      />
      {p.children}
    </div>
  );
}

/** Questions to ask with one press. A question is read whole, so these are chips that wrap, not buttons that cut a
 *  long label short. */
export function Suggestions({ items, onPick, disabled, label, arrow }: { items: string[]; onPick: (q: string) => void; disabled?: boolean; label?: string; arrow?: boolean }) {
  return (
    <ul className="pchips" aria-label={label}>
      {items.map((q) => (
        <li key={q}>
          <button type="button" className="pchip" disabled={disabled} onClick={() => onPick(q)}>
            <span>{q}</span>
            {arrow && <Icon icon={ArrowRight} size="xsm" color="inherit" />}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Who answers, with a dot: the accent for a Claude model, a neutral one for the built-in planner, a ring while the
 *  site is still being asked. */
export function Answerer({ tone, children }: { tone: "claude" | "planner" | "checking"; children: ReactNode }) {
  return (
    <span className={`pwho is-${tone}`}>
      <i aria-hidden="true" />
      <span>{children}</span>
    </span>
  );
}
