// A first visit: the graph loads into the tab, then the answer, the routes on a map and the top 10.
import React from "react";
import { at, cue } from "../lib";
import { placement, Screen } from "../kit";
import type { SceneScript } from "../script";

export const Overview: React.FC<{ s: SceneScript }> = ({ s }) => {
  const two = cue(s, 1);
  return (
    <Screen {...placement(s)} url="stowaway.byharsh.cv/dashboard" label="The real site: a first visit, loading sped up" at={0}
      shots={[
        [0, 720, 450, 1],
        [two - 0.4, 720, 450, 1],
        [at(s, 1, "in a sentence"), 560, 250, 1.9],
        [at(s, 1, "the routes"), 1140, 690, 1.75],
        [at(s, 1, "the top 10"), 600, 680, 1.6],
      ]} />
  );
};
