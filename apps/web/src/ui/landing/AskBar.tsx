// The start page's way into the agent, under the place picker on the fold: a question about the visitor's place, taken
// straight to Ask with the place (?q= and &place=), where it is answered as soon as the graph is open. Left empty, it
// asks the question its placeholder shows. index.html draws the same row before the script arrives (DESIGN.md 7a).
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import { InputGroup } from "@astryxdesign/core/InputGroup";
import { TextInput } from "@astryxdesign/core/TextInput";
import { the } from "../../lib/names";
import { useHome } from "../../lib/place";
import { Agent } from "../icons";

export function AskBar() {
  const { id, place } = useHome();
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const where = place ? the(place.name) : "my country";
  const example = `What should ${where} watch for next?`;
  const go = () => {
    const p = new URLSearchParams({ q: q.trim() || example });
    if (id != null) p.set("place", String(id));
    nav(`/ask?${p}`);
  };
  return (
    <form className="hero-ask" onSubmit={(e) => { e.preventDefault(); go(); }}>
      <InputGroup label="Or ask the agent about your country" size="lg">
        <TextInput label="Your question for the agent" isLabelHidden value={q} onChange={(v) => setQ(v)} placeholder={example} startIcon={<Icon icon={Agent} />} enterKeyHint="send" autoComplete="off" />
        <Button type="submit" label="Ask" />
      </InputGroup>
    </form>
  );
}
