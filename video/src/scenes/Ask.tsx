// Ask in plain words: the built-in planner answers with the agent's tools, and every lookup opens to its Cypher.
import React from "react";
import { at, cue } from "../lib";
import { placement, Screen } from "../kit";
import type { SceneScript } from "../script";

export const Ask: React.FC<{ s: SceneScript }> = ({ s }) => (
  <Screen {...placement(s)} url="stowaway.byharsh.cv/ask" label="The real site: the built-in planner, no key" at={0}
    shots={[
      [0, 720, 450, 1],
      [at(s, 0, "An agent"), 720, 450, 1],
      [at(s, 0, "answers"), 600, 400, 1.45],
      [cue(s, 1) - 0.2, 600, 400, 1.45],
      [cue(s, 1) + 0.7, 600, 430, 1.85],
    ]} />
);
