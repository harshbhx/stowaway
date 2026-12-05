import React from "react";
import { AbsoluteFill, Audio, getStaticFiles, Sequence, staticFile } from "remotion";
import { lineTimes, sceneFrames, starts, TOTAL } from "./lib";
import { SCRIPT, type SceneId, type SceneScript } from "./script";
import { C, F } from "./theme";
import { Caption, Grain, useFonts } from "./ui";
import { useLight } from "./transitions";
import { SceneClock } from "./clock";
import { Ask } from "./scenes/Ask";
import { Built } from "./scenes/Built";
import { Claude } from "./scenes/Claude";
import { Close } from "./scenes/Close";
import { Graph } from "./scenes/Graph";
import { Hook } from "./scenes/Hook";
import { Overview } from "./scenes/Overview";
import { Problem } from "./scenes/Problem";
import { Relate } from "./scenes/Relate";
import { Reveal } from "./scenes/Reveal";
import { Title } from "./scenes/Title";
import { Try } from "./scenes/Try";

export const SCENES: Record<SceneId, React.FC<{ s: SceneScript }>> = {
  hook: Hook, title: Title, problem: Problem, graph: Graph, overview: Overview, reveal: Reveal,
  ask: Ask, claude: Claude, relate: Relate, built: Built, try: Try, close: Close,
};

const hasMix = () => getStaticFiles().some((f) => f.name === "mix.wav");

/** One scene with its captions and the film's finish (a soft vignette, grain over everything). Rendered
 *  alone (S-<id>) or inside the whole film: either way it looks the same, frame for frame. */
export const SceneFrame: React.FC<{ s: SceneScript }> = ({ s }) => {
  const Scene = SCENES[s.id];
  const k = SCRIPT.findIndex((x) => x.id === s.id);
  const light = useLight(sceneFrames(s), k === 0 ? "cut" : s.into, SCRIPT[k + 1]?.into ?? "end");
  const next = SCRIPT[k + 1]?.into ?? "end";
  return (
    <AbsoluteFill style={{ background: C.canvas, color: C.ink, fontFamily: F.sans }}>
      <SceneClock.Provider value={{ frames: sceneFrames(s), next }}>
        <Scene s={s} />
      </SceneClock.Provider>
      <AbsoluteFill style={{ background: "radial-gradient(125% 100% at 50% 46%, transparent 60%, rgba(1,1,2,.55))", pointerEvents: "none" }} />
      <Caption lines={lineTimes(s)} />
      <Grain />
      {light < 1 ? <AbsoluteFill style={{ background: "#000", opacity: 1 - light }} /> : null}
    </AbsoluteFill>
  );
};

/** A scene by itself, with its stretch of the mix so it can be checked with sound in the studio. */
export const Single: React.FC<{ id: SceneId }> = ({ id }) => {
  useFonts();
  const k = SCRIPT.findIndex((s) => s.id === id);
  return (
    <AbsoluteFill>
      <SceneFrame s={SCRIPT[k]} />
      {hasMix() ? <Audio src={staticFile("mix.wav")} trimBefore={starts[k]} /> : null}
    </AbsoluteFill>
  );
};

export const Film: React.FC = () => {
  useFonts();
  return (
    <AbsoluteFill style={{ background: C.canvas }}>
      {SCRIPT.map((s, k) => (
        <Sequence key={s.id} from={starts[k]} durationInFrames={sceneFrames(s)} name={s.id}>
          <SceneFrame s={s} />
        </Sequence>
      ))}
      {hasMix() ? <Audio src={staticFile("mix.wav")} /> : null}
    </AbsoluteFill>
  );
};
export { TOTAL };
