// A word from lib/words.ts with its plain meaning one tap away. Use it the first time a page says a
// word a newcomer may not know, not on every mention.
import type { ReactNode } from "react";
import { InfoTip } from "@astryxdesign/core/InfoTip";
import { WORDS, type WordKey } from "../lib/words";

export function Term({ k, children }: { k: WordKey; children?: ReactNode }) {
  const w = WORDS[k];
  return (
    <span className="term">
      {children ?? w.word}
      <InfoTip size="xsm" label={`What "${w.word}" means`} content={w.text} />
    </span>
  );
}

/** Just the (i), for beside a heading: inside a heading its label would be read as part of the title. */
export function Tip({ k }: { k: WordKey }) {
  const w = WORDS[k];
  return <InfoTip size="xsm" label={`What "${w.word}" means`} content={w.text} />;
}
