"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import portraitData from "./showroom-portraits.json";

type Side = "left" | "right";
type HistoricalPortrait = { file: string; year: number; homeSide?: string; scale?: number; cropSides?: boolean; partial?: boolean };
const portraits: Record<string, HistoricalPortrait | {source:string}> = portraitData;

export default function ShowroomPortrait({name, season, side, matchPortrait}: {
  name:string; season:number; side:Side; matchPortrait:ReactNode;
}) {
  const [unavailable, setUnavailable] = useState<string>();
  const portrait = portraits[`${name}|${season}`];
  if(portrait&&"source" in portrait)return portrait.source==="match"?matchPortrait:null;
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
