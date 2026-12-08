"use client";

import { useState, type CSSProperties } from "react";
import portraitData from "./showroom-portraits.json";

type Side = "left" | "right";
type HistoricalPortrait = { file: string; year: number; homeSide?: string; scale?: number; cropSides?: boolean; partial?: boolean };
const portraits: Record<string, HistoricalPortrait> = portraitData;

export default function ShowroomPortrait({name, season, side}: {name: string; season: number; side: Side}) {
  const [unavailable, setUnavailable] = useState<string>();
  const portrait = portraits[`${name}|${season}`];
  const homeSide=portrait?.homeSide;
  const mirrored=(homeSide==="left"||homeSide==="right")&&homeSide!==side;
  const style = {"--showroom-zoom": portrait?.scale ?? 1, "--showroom-direction": mirrored ? -1 : 1} as CSSProperties;
  return <div className={`portrait-shell showroom-portrait ${side}${portrait?.cropSides ? " showroom-portrait-bounded" : ""}${portrait?.partial ? " showroom-portrait-partial" : ""}`} style={style}>
    {portrait && unavailable !== portrait.file ?
      // eslint-disable-next-line @next/next/no-img-element
      <img src={`/showroom/portraits/${portrait.file}`} alt={`${name}, ${portrait.year}`} onError={() => setUnavailable(portrait.file)}/> :
      <div className="player-silhouette" aria-label={`${name} silhouette`}><span/><i/></div>}
  </div>;
}
