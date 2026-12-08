import React from "react";
import { Composition } from "remotion";
import { BaFlight9Short, BA9_FRAMES } from "./videos/ba9/Bridge";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="BaFlight9Short" component={BaFlight9Short} durationInFrames={BA9_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
