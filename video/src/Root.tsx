import React from "react";
import { Composition } from "remotion";
import { Film, Single } from "./Film";
import { sceneFrames, TOTAL } from "./lib";
import { SCRIPT } from "./script";
import { Thumb } from "./Thumb";
import { FPS, H, W } from "./theme";

export const Root: React.FC = () => (
  <>
    <Composition id="Film" component={Film} durationInFrames={TOTAL} fps={FPS} width={W} height={H} />
    <Composition id="Thumb" component={Thumb} durationInFrames={1} fps={FPS} width={W} height={H} />
    {SCRIPT.map((s) => (
      <Composition key={s.id} id={`S-${s.id}`} component={Single} defaultProps={{ id: s.id }} durationInFrames={sceneFrames(s)} fps={FPS} width={W} height={H} />
    ))}
  </>
);
