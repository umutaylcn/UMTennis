import { type ReactNode } from "react";
import { showroomRoundLabel, sectionLabels, surfaceLabel, type Language } from "./view-labels";

const paths = {
  filters:"M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm6 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z",
  bookmark:"M6 3h12v18l-6-4-6 4z",
  star:"M12 2l3 6.6 7 .9-5.2 5 .9 7-5.7-3.4-5.7 3.4.9-7L2 9.5l7-.9Z",
  close:"M6 6l12 12M18 6L6 18",
  refresh:"M21 4v6h-6M3 20v-6h6M4 10a8.3 8.3 0 0 1 15-3l2 3M3 14l2 3a8.3 8.3 0 0 0 15-3",
  profile:"M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21a8 7 0 0 1 16 0Z",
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
  return <>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src="/assets/umtennis-ball.png" width="35" height="35" alt=""/>
    <span>UM<b>TENNIS</b></span>
  </>;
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
  surface:string; match_strength:number;round:string; tournament_name:string; p1_win_probability:number; p2_win_probability:number;
};

function title(name:string){
  return name.split(" ").slice(1).join(" ") || name;
}

export function Poster<T extends Fixture>({match,language,caption,portraits,onOpen}:{
  match:T; language:Language; caption:string; portraits:(match:T)=>ReactNode; onOpen:(match:T)=>void;
}){
  const copy=studioCopy[language];
  const court=match.surface.toLowerCase();
  const length=Math.max(title(match.p1_name).length,title(match.p2_name).length+2);
  const names=<span lang="en" className={length>14?"poster-title longest":length>10?"poster-title long":"poster-title"}>
    <span>{title(match.p1_name)} {match.p1_season&&<small>{match.p1_season}</small>}</span>
    <i>vs</i>
    <span>{title(match.p2_name)} {match.p2_season&&<small>{match.p2_season}</small>}</span>
  </span>;
  return <article className="poster mini" data-surface={court}>
    <button className="poster-scene" type="button" onClick={()=>onOpen(match)} key={match.match_id}
      aria-label={[copy[0],match.p1_name,match.p1_season,"vs",match.p2_name,match.p2_season,match.tournament_name,caption].join(" ")}>
      <span className="stadium" aria-hidden="true"/>
      <span className="poster-art" aria-hidden="true">{portraits(match)}</span>
      <span className="poster-copy" aria-live="polite">
        {names}
        <span className="poster-meta"><Icon name="rankings"/>{match.tournament_name}<i/><Icon name="court"/>{surfaceLabel(match.surface,language)}</span>
      </span>
      <span className="poster-odds">
        <span className="poster-quality" title={sectionLabels[language].strength}><Icon name="rankings"/>{showroomRoundLabel(match.round,language)} <b>★</b> {match.match_strength.toLocaleString(language,{minimumFractionDigits:1})}</span>
        {[match.p1_win_probability,match.p2_win_probability].map((value,n)=><span key={n} className={value>.5?"better":""}>{value.toLocaleString(language,{style:"percent",minimumFractionDigits:1,maximumFractionDigits:1})}</span>)}
      </span>
    </button>
  </article>;
}
