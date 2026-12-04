"use client";

import { useState } from "react";
import portraitData from "./showroom-portraits.json";

type Side = "left" | "right";
type HistoricalPortrait = { file: string; year: number; homeSide?: Side };
const portraits: Record<string, HistoricalPortrait> = portraitData;

export default function ShowroomPortrait({name, season, side}: {name: string; season: number; side: Side}) {
  const [unavailable, setUnavailable] = useState<string>();
  const portrait = portraits[`${name}|${season}`];
  const mirrored = portrait?.homeSide && portrait.homeSide !== side;
  return <div className={`portrait-shell ${side}${mirrored ? " portrait-mirrored" : ""}`}>
    {portrait && unavailable !== portrait.file ?
      // eslint-disable-next-line @next/next/no-img-element
      <img src={`/showroom/portraits/${portrait.file}`} alt={`${name}, ${portrait.year}`} onError={() => setUnavailable(portrait.file)}/> :
      <div className="player-silhouette" aria-label={`${name} silhouette`}><span/><i/></div>}
  </div>;
}
