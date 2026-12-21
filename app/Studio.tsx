import { useState, type ReactNode } from "react";
import { sectionLabels, surfaceLabel, type Language } from "./view-labels";

const paths = {
  matches: "M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2Zm2-2v4m10-4v4M3 9h18M7 13h3m4 0h3m-10 4h3",
  previous: "M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v6l4 2",
  showroom: "M4 3h16v18H4zM4 8h16M8 3l3 5m3-5 3 5m-7 4 5 2.7-5 2.8z",
  rankings: "M7 3h10v5c0 8-10 8-10 0ZM7 5H3c0 5 2 7 5 7m9-7h4c0 5-2 7-5 7m-4 3v5m-5 1h10",
  model: "M3 7l9-5 9 5-9 5ZM3 12l9 5 9-5M3 17l9 5 9-5",
  chart: "M4 19V9m5 10V4m6 15v-7m5 7V7",
  court: "M2 5h20v14H2zM5 5v14m14 0V5M2 8h20M2 16h20M12 5v14M5 12h14",
  sun: "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4",
  moon: "M20.9 13A9 9 0 1 1 11 3a7.5 7.5 0 0 0 9.9 10Z",
  globe: "M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M2.5 12h19M12 2.5c-5.5 4-5.5 15 0 19 5.5-4 5.5-15 0-19Z",
  clock: "M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M12 6v6l4 2",
  left: "M15 5l-7 7 7 7", right: "M9 5l7 7-7 7",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6",
  info: "M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M12 11v5m0-9v.4",
};

export function Icon({name}:{name:keyof typeof paths}){
  return <svg className="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>;
}

export function Wordmark(){
  return <><svg width="35" height="35" viewBox="0 0 40 40" aria-hidden="true">
    <circle cx="20" cy="20" r="19" fill="#c5fa42"/>
    <path d="M1 18Q19 19 20 1M20 39Q21 21 39 22" fill="none" stroke="#09201c" strokeWidth="3.5"/>
  </svg><span>UM<b>Tennis</b></span></>;
}

export const studioCopy = {
  en:["Match analysis","Next match","Previous match","Change theme","Elo rankings","Results","Season Elo","View all"],
  tr:["Maç analizi","Sonraki maç","Önceki maç","Temayı değiştir","Elo sıralaması","Sonuçlar","Sezonluk Elo","Tümünü gör"],
  fr:["Analyse du match","Match suivant","Match précédent","Changer de thème","Classement Elo","Résultats","Elo par saison","Tout voir"],
  es:["Análisis del partido","Partido siguiente","Partido anterior","Cambiar tema","Clasificación Elo","Resultados","Elo por temporada","Ver todo"],
  de:["Matchanalyse","Nächstes Match","Vorheriges Match","Design ändern","Elo-Rangliste","Ergebnisse","Saison-Elo","Alle ansehen"],
  it:["Analisi partita","Prossima partita","Partita precedente","Cambia tema","Classifica Elo","Risultati","Elo per stagione","Vedi tutti"],
} as const;

type Fixture = {
  match_id:number; p1_name:string; p2_name:string; p1_season?:number; p2_season?:number;
  surface:string; tournament_name:string; p1_win_probability:number; p2_win_probability:number;
};

function title(name:string){
  return name.split(" ").slice(1).join(" ") || name;
}

export function Poster<T extends Fixture>({matches,language,caption,portraits,onOpen,compact=false}:{
  matches:T[]; language:Language; caption:string; portraits:(match:T)=>ReactNode; onOpen:(match:T)=>void; compact?:boolean;
}){
  const [index,setIndex]=useState(0);
  const position=index%matches.length;
  const match=matches[position];
  const copy=studioCopy[language];
  const court=match.surface.toLowerCase();
  const length=Math.max(title(match.p1_name).length,title(match.p2_name).length+2);
  const names=<span className={length>14?"poster-title longest":length>10?"poster-title long":"poster-title"}>
    <span>{title(match.p1_name)} {match.p1_season&&<small>{match.p1_season}</small>}</span>
    <span><i>vs</i> {title(match.p2_name)} {match.p2_season&&<small>{match.p2_season}</small>}</span>
  </span>;
  return <article className={compact?"poster mini":match.p1_season?"poster feature":"poster feature scheduled"} data-surface={court}>
    <button className="poster-scene" type="button" onClick={()=>onOpen(match)} key={match.match_id}
      aria-label={[copy[0],match.p1_name,match.p1_season,"vs",match.p2_name,match.p2_season,match.tournament_name,caption].join(" ")}>
      <span className="stadium" aria-hidden="true"/>
      <span className="poster-art" aria-hidden="true">{portraits(match)}</span>
      <span className="poster-copy" aria-live="polite">
        {!compact&&<span className="poster-label"><Icon name={match.p1_season?"showroom":"matches"}/>{match.p1_season?sectionLabels[language].showroom:"ATP Tour"}<span>{caption}</span></span>}
        {names}
        <span className="poster-meta"><Icon name="rankings"/>{match.tournament_name}<i/><Icon name="court"/>{surfaceLabel(match.surface,language)}</span>
        {!compact&&<span className="action"><Icon name="chart"/>{copy[0]}</span>}
      </span>
      {compact&&<span className="poster-odds">
        {[match.p1_win_probability,match.p2_win_probability].map((value,n)=><span key={n} className={value>.5?"better":""}>{(value*100).toFixed(1)}%</span>)}
      </span>}
    </button>
    {matches.length>1&&<div className="slide-controls">
      <span>{String(position+1).padStart(2,"0")} <i>/</i> {String(matches.length).padStart(2,"0")}</span>
      <button type="button" aria-label={copy[2]} onClick={()=>setIndex((position+matches.length-1)%matches.length)}><Icon name="left"/></button>
      <button type="button" aria-label={copy[1]} onClick={()=>setIndex((position+1)%matches.length)}><Icon name="right"/></button>
    </div>}
  </article>;
}
