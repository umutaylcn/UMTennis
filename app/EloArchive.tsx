"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Icon, studioCopy } from "./Studio";
import { matchesSearch } from "./search";
import { surfaceLabel, type Language } from "./view-labels";

const dimensions = ["Overall", "Hard", "Clay", "Grass"] as const;
const pageSize = 40;
type Dimension = typeof dimensions[number];
type Rating = [string, number, number | null, number | null, number | null];
type Archive = {
  stateAsOf: string; divisor: number; current: Rating[]; seasons: Record<string, Rating[]>;
  peaks: Record<Dimension, [string, number, number, number][]>;
};

const copy = {
  en: {
    heading:"Elo Ranking",
    current:"Current", peaks:"All-time peaks", season:"Season", player:"Player", surface:"Surface", scope:"Period", overall:"Overall",
    yearEnd:"Season-end Elo for players who competed that year. The latest season uses available data.",
    peakRule:"Each player’s highest recorded post-match Elo. Peak years can differ by surface.",
    currentRule:"Latest available UMTennis Elo for active players.", data:"Data through",
    simulator:"Choose a season-end snapshot or each player’s peak on the selected surface.",
    prime:"Surface peak",
    method:"50% overall Elo + 50% surface Elo. A cross-era simulation, not an ensemble prediction or a calibrated probability.",
    search:"Search player", more:"Show more", less:"Show less", empty:"No ratings found.", peakYear:"Peak year",
    podium:"Top three", standings:"Leaderboard", places:["1st place", "2nd place", "3rd place"],
    pending:"Loading Elo archive…", failed:"Elo archive could not load.", retry:"Try again", noSurface:"No recorded Elo on this surface for this selection.",
  },
  tr: {
    heading:"Elo Sıralaması",
    current:"Güncel", peaks:"Tüm zamanların zirvesi", season:"Sezon", player:"Oyuncu", surface:"Zemin", scope:"Dönem", overall:"Genel",
    yearEnd:"O yıl oynayan oyuncuların sezon sonu Elo’su. Son sezon için mevcut veriler kullanılır.",
    peakRule:"Her oyuncunun maç sonrası ulaştığı en yüksek Elo. Zirve sezonu zemine göre değişebilir.",
    currentRule:"Aktif oyuncuların son kaydedilen UMTennis Elo’su.", data:"Son veri",
    simulator:"Her oyuncu için ayrı ayrı sezon sonunu veya seçili zemindeki Elo zirvesini kullan.",
    prime:"Zemin zirvesi",
    method:"%50 genel Elo + %50 zemin Elo’su. Bu bir dönemler arası simülasyon; ensemble tahmini veya kalibre edilmiş kazanma olasılığı değil.",
    search:"Oyuncu ara", more:"Daha fazla göster", less:"Daha az göster", empty:"Elo kaydı bulunamadı.", peakYear:"Zirve sezonu",
    podium:"İlk üç", standings:"Sıralama", places:["1. sıra", "2. sıra", "3. sıra"],
    pending:"Elo arşivi yükleniyor…", failed:"Elo arşivi yüklenemedi.", retry:"Tekrar dene", noSurface:"Bu seçimde ilgili zemin için Elo kaydı yok.",
  },
  fr: {
    heading:"Classement Elo", current:"Actuel", peaks:"Records historiques", season:"Saison", player:"Joueur", surface:"Surface", scope:"Période", overall:"Toutes surfaces",
    yearEnd:"Elo de fin de saison des joueurs ayant disputé des matchs cette année-là. Pour la dernière saison, seules les données disponibles sont utilisées.",
    peakRule:"Meilleur Elo enregistré après un match pour chaque joueur. L’année du record peut varier selon la surface.",
    currentRule:"Dernier Elo UMTennis disponible pour les joueurs actifs.", data:"Données au",
    search:"Rechercher un joueur", more:"Afficher plus", less:"Afficher moins", empty:"Aucun classement trouvé.", peakYear:"Année du record",
    podium:"Les trois premiers", standings:"Classement", places:["1re place","2e place","3e place"],
    pending:"Chargement des archives Elo…", failed:"Impossible de charger les archives Elo.", retry:"Réessayer",
  },
  es: {
    heading:"Clasificación Elo", current:"Actual", peaks:"Récords históricos", season:"Temporada", player:"Jugador", surface:"Superficie", scope:"Periodo", overall:"General",
    yearEnd:"Elo al cierre de temporada de los jugadores que compitieron ese año. Para la última temporada se usan los datos disponibles.",
    peakRule:"El Elo más alto de cada jugador tras un partido. El año del récord puede variar según la superficie.",
    currentRule:"Último Elo UMTennis disponible de los jugadores activos.", data:"Datos hasta",
    search:"Buscar jugador", more:"Mostrar más", less:"Mostrar menos", empty:"No se encontraron puntuaciones.", peakYear:"Año del récord",
    podium:"Los tres primeros", standings:"Clasificación", places:["1.er puesto","2.º puesto","3.er puesto"],
    pending:"Cargando el archivo Elo…", failed:"No se pudo cargar el archivo Elo.", retry:"Reintentar",
  },
  de: {
    heading:"Elo-Rangliste", current:"Aktuell", peaks:"Allzeit-Bestwerte", season:"Saison", player:"Spieler", surface:"Belag", scope:"Zeitraum", overall:"Gesamt",
    yearEnd:"Elo zum Saisonende für Spieler, die in diesem Jahr angetreten sind. Für die neueste Saison gelten die verfügbaren Daten.",
    peakRule:"Höchster nach einem Match erfasster Elo-Wert je Spieler. Das Bestjahr kann sich je nach Belag unterscheiden.",
    currentRule:"Letzter verfügbarer UMTennis-Elo-Wert der aktiven Spieler.", data:"Datenstand",
    search:"Spieler suchen", more:"Mehr anzeigen", less:"Weniger anzeigen", empty:"Keine Elo-Werte gefunden.", peakYear:"Bestjahr",
    podium:"Die besten drei", standings:"Rangliste", places:["1. Platz","2. Platz","3. Platz"],
    pending:"Elo-Archiv wird geladen…", failed:"Das Elo-Archiv konnte nicht geladen werden.", retry:"Erneut versuchen",
  },
  it: {
    heading:"Classifica Elo", current:"Attuale", peaks:"Massimi storici", season:"Stagione", player:"Giocatore", surface:"Superficie", scope:"Periodo", overall:"Generale",
    yearEnd:"Elo di fine stagione dei giocatori che hanno gareggiato in quell’anno. Per l’ultima stagione si usano i dati disponibili.",
    peakRule:"Elo più alto registrato dopo un incontro per ogni giocatore. L’anno del record può variare in base alla superficie.",
    currentRule:"Ultimo Elo UMTennis disponibile per i giocatori attivi.", data:"Dati al",
    search:"Cerca giocatore", more:"Mostra di più", less:"Mostra di meno", empty:"Nessun punteggio trovato.", peakYear:"Anno del record",
    podium:"I primi tre", standings:"Classifica", places:["1º posto","2º posto","3º posto"],
    pending:"Caricamento dell’archivio Elo…", failed:"Impossibile caricare l’archivio Elo.", retry:"Riprova",
  },
};

type Portrait = (name:string)=>ReactNode;

function useArchive(){
  const [data,setData] = useState<Archive|null>(null);
  const [failed,setFailed] = useState(false);
  const [attempt,setAttempt] = useState(0);

  useEffect(()=>{
    const request=new AbortController();
    fetch("/data/elo-archive.json",{signal:request.signal})
      .then(response=>{if(!response.ok)throw Error("Elo archive unavailable");return response.json() as Promise<Archive>;})
      .then(setData)
      .catch(()=>{if(!request.signal.aborted)setFailed(true);});
    return ()=>request.abort();
  },[attempt]);
  return {data,failed,retry:()=>{setFailed(false);setAttempt(attempt+1);}};
}

export function Leaders({language,onOpen}:{language:Language;onOpen:()=>void}){
  const {data,failed,retry}=useArchive();
  const labels=copy[language];
  const leaders=data?.current.slice().sort((a,b)=>b[1]-a[1]).slice(0,5);
  return <section className="leaders">
    <h2><Icon name="rankings"/>{studioCopy[language][4]}<button onClick={onOpen}>{studioCopy[language][7]} <Icon name="right"/></button></h2>
    {!leaders?<p role="status">{failed?<button onClick={retry}>{labels.retry}</button>:labels.pending}</p>:
      <ol>{leaders.map(([name,value],i)=><li key={name}>
        <span>{i+1}</span><strong>{name}</strong>
        <i aria-hidden="true"><i style={{width:value/leaders[0][1]*100+"%"}}/></i>
        <b>{Math.round(value)} <small>Elo</small></b>
      </li>)}</ol>}
  </section>;
}

export default function EloArchive({language,portrait}:{language:Language;portrait:Portrait}){
  const {data,failed,retry}=useArchive();
  const labels=copy[language];
  return <section className="fixture-column elo-archive elo-rankings">
    <h1 className="elo-ranking-heading"><span className="eyebrow"><Icon name="rankings"/> UMTennis</span>{studioCopy[language][4]}</h1>
    {!data?<div className="message-card" role="status">{failed?labels.failed:labels.pending}
      {failed&&<button className="showroom-cta" type="button" onClick={retry}>{labels.retry}</button>}
    </div>:<Rankings portrait={portrait} data={data} labels={labels} language={language}/>}
  </section>;
}

function Rankings({data,labels,language,portrait}:{portrait:Portrait;data:Archive;labels:typeof copy[Language];language:Language}){
  const [selected,setSelected]=useState("");
  const [period,setPeriod]=useState("current");
  const [dimension,setDimension]=useState<Dimension>("Overall");
  const [query,setQuery]=useState("");
  const [limit,setLimit]=useState(pageSize);
  const profile=useRef<HTMLElement>(null);
  function choosePlayer(name:string){
    setSelected(name);
    if(window.matchMedia("(max-width:760px)").matches){
      requestAnimationFrame(()=>profile.current?.scrollIntoView({
        block:"start",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"
      }));
    }
  }
  const moreButton=useRef<HTMLButtonElement>(null);
  const filters=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const closeOutside=(event:PointerEvent)=>{
      if(event.target instanceof Node&&!filters.current?.contains(event.target))
        filters.current?.querySelectorAll("details[open]").forEach(menu=>menu.removeAttribute("open"));
    };
    document.addEventListener("pointerdown",closeOutside);
    return ()=>document.removeEventListener("pointerdown",closeOutside);
  },[]);
  const isPeak=period==="peaks";
  const ranked=(()=>{
    const index=dimensions.indexOf(dimension)+1;
    const rows:[string,number|null,number?][]=period==="peaks"?data.peaks[dimension].map(([name,value,year])=>[name,value,year]):
      (period==="current"?data.current:data.seasons[period]??[]).map(row=>[row[0],row[index] as number|null]);
    return rows.filter((row):row is [string,number,number?]=>row[1]!=null)
      .sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))
      .map(([name,value,year],index)=>({name,value,year,rank:index+1}));
  })();
  const visible=ranked.filter(row=>matchesSearch(query,[row.name]));
  const tableRows=visible.slice(0,limit);
  const focus=tableRows.find(row=>row.name===selected)??tableRows[0];
  const periods=[{value:"current",label:labels.current},{value:"peaks",label:labels.peaks}];
  const seasons=Object.keys(data.seasons).sort((a,b)=>Number(b)-Number(a)).map(year=>({value:year,label:year}));
  const surfaces=dimensions.map(key=>({value:key,label:key==="Overall"?labels.overall:surfaceLabel(key,language)}));
  return <div className="elo-panel" data-ranking-surface={dimension.toLowerCase()}>
    <div className="elo-controls" ref={filters}>
      <RankingFilter title={labels.scope} value={period} groups={[{options:periods},{title:labels.season,options:seasons}]}
        onChange={value=>{setPeriod(value);setLimit(pageSize);}}/>
      <RankingFilter title={labels.surface} value={dimension} surface groups={[{options:surfaces}]}
        onChange={value=>{setDimension(value as Dimension);setLimit(pageSize);}}/>
    </div>
    <div className="standings">
    {focus&&<aside ref={profile} key={focus.name} className="focus" aria-live="polite">
      <div className="focus-top" data-initials={focus.name.split(/\s+/).map(part=>part[0]).slice(0,2).join("")}>
        <span>#{focus.rank}</span>
        <div className="analysis-player right"><div className="analysis-photo-zone">{portrait(focus.name)}</div></div>
        <div><h2>{focus.name}</h2><strong>{Math.round(focus.value)} Elo</strong>{focus.year&&<small> · {focus.year}</small>}</div>
      </div>
      <History key={dimension+period} season={Number(period)} data={data} name={focus.name} dimension={dimension} language={language}/>
    </aside>}
    <div className="elo-board">
      <div className="elo-board-toolbar">
        <h2 id="elo-standings-heading">{labels.standings}</h2>
        <label className="elo-search"><span className="elo-visually-hidden">{labels.search}</span><input type="search" placeholder={labels.search} value={query} onChange={event=>{setQuery(event.target.value);setLimit(pageSize);}}/></label>
      </div>
      {tableRows.length>0&&<table aria-labelledby="elo-standings-heading"><thead><tr><th scope="col">#</th><th scope="col">{labels.player}</th><th scope="col">Elo</th>{isPeak&&<th scope="col">{labels.peakYear}</th>}</tr></thead>
        <tbody>{tableRows.map(row=><tr key={row.name} data-rank={row.rank} data-rank-tier={row.rank<=3?["gold","silver","bronze"][row.rank-1]:row.rank<=10?"top-ten":undefined}><td><span className="elo-rank-chip">{row.rank}</span></td><th scope="row"><button onClick={()=>choosePlayer(row.name)} aria-pressed={row===focus}>{row.name}</button></th><td className="elo-row-rating">{Math.round(row.value)}<span className="elo-rating-unit" aria-hidden="true">Elo</span></td>{isPeak&&<td>{row.year}</td>}</tr>)}</tbody>
      </table>}
      {!visible.length&&<p className="elo-empty" role="status">{labels.empty}</p>}
      {visible.length>pageSize&&<div className="elo-page-actions">
        {limit>pageSize&&<button type="button" className="showroom-cta elo-less" onClick={()=>{
          setLimit(pageSize);
          requestAnimationFrame(()=>moreButton.current?.focus());
        }}>{labels.less}</button>}
        {visible.length>limit&&<button type="button" className="showroom-cta elo-more" ref={moreButton} onClick={()=>setLimit(current=>current+pageSize)}>{labels.more}</button>}
      </div>}
    </div>
    </div>
    <div className="elo-ranking-footer">
      <p>{isPeak?labels.peakRule:period==="current"?labels.currentRule:labels.yearEnd} <span>{labels.data}: {new Intl.DateTimeFormat(language,{dateStyle:"medium",timeZone:"UTC"}).format(new Date(data.stateAsOf))}.</span></p>
    </div>
  </div>;
}

type FilterGroup = {title?:string;options:{value:string;label:string}[]};

function RankingFilter({title,value,surface=false,groups,onChange}:{
  title:string;value:string;surface?:boolean;groups:FilterGroup[];onChange:(value:string)=>void;
}){
  const menu=useRef<HTMLDetailsElement>(null);
  const trigger=useRef<HTMLElement>(null);
  const chosen=groups.flatMap(group=>group.options).find(option=>option.value===value)?.label??value;
  const close=()=>{if(menu.current)menu.current.open=false;trigger.current?.focus();};
  const closeOnEscape=(event:KeyboardEvent)=>{
    if(event.key==="Escape"&&menu.current?.open){event.preventDefault();close();}
  };
  return <details className={surface?"elo-filter elo-filter-surface":"elo-filter"} ref={menu} onToggle={event=>{
    const self=event.currentTarget;
    if(self.open)self.parentElement?.querySelectorAll<HTMLDetailsElement>("details[open]").forEach(other=>{
      if(other!==self)other.open=false;
    });
  }}>
    <summary ref={trigger} onKeyDown={closeOnEscape}>
      <span className="elo-filter-title">{title}</span>
      <strong>{chosen}</strong><i aria-hidden="true"/>
    </summary>
    <div className="elo-filter-popover">
      {groups.map((group,index)=><div className={group.title?"elo-filter-years":"elo-filter-options"} key={index}>
        {group.title&&<div className="elo-filter-caption">{group.title}</div>}
        {group.options.map(option=><button type="button" key={option.value} aria-pressed={option.value===value}
          data-court={surface?option.value.toLowerCase():undefined}
          onKeyDown={closeOnEscape} onClick={()=>{onChange(option.value);close();}}>
          {option.label}
        </button>)}
      </div>)}
    </div>
  </details>;
}

function History({data,name,dimension,language,season}:{season:number;data:Archive;name:string;dimension:Dimension;language:Language}){
  const index=dimensions.indexOf(dimension)+1;
  const points=Object.entries(data.seasons).flatMap(([year,rows])=>{
    const value=rows.find(row=>row[0]===name)?.[index];
    return typeof value==="number"?[{year:Number(year),value}]:[];
  });
  const [hover,setHover]=useState<number>();
  const first=points[0],last=points.at(-1);
  if(!first||!last)return null;
  const low=Math.floor(Math.min(...points.map(p=>p.value))/100)*100;
  const high=Math.max(low+100,Math.ceil(Math.max(...points.map(p=>p.value))/100)*100);

  const current=points[hover??-1]??points.find(point=>point.year===season)??last;
  const x=(year:number)=>first===last?210:48+320*(year-first.year)/(last.year-first.year);
  const y=(value:number)=>150-126*(value-low)/(high-low);
  const path=points.map(point=>x(point.year)+","+y(point.value)).join(" ");
  return <div className="trend">
    <h3>{studioCopy[language][6]} · {dimension==="Overall"?copy[language].overall:surfaceLabel(dimension,language)}</h3>
    <p>{current.year} · <b>{Math.round(current.value)} Elo</b></p>
    <svg viewBox="0 0 390 186" onPointerLeave={()=>setHover(undefined)} aria-label={studioCopy[language][6]}>
      {[high,(low+high)/2,low].map(tick=><g key={tick}><text x="0" y={y(tick)+4}>{tick}</text><line x1="48" x2="368" y1={y(tick)} y2={y(tick)}/></g>)}
      <polyline points={path}/>
      {points.map(({year,value},i)=><g key={year} onPointerEnter={()=>setHover(i)} tabIndex={0} role="img" aria-label={year+" · "+Math.round(value)+" Elo"} onFocus={()=>setHover(i)} onBlur={()=>setHover(undefined)}>
        <circle cx={x(year)} cy={y(value)} r={year===current.year?5:3}/>
        <circle cx={x(year)} cy={y(value)} r="10" opacity="0"/>
        {(i===0||i===points.length-1||year%5===0&&year-first.year>(last.year-first.year)*.2&&last.year-year>(last.year-first.year)*.2)&&<text x={x(year)} y="180" textAnchor="middle">{year}</text>}
      </g>)}
    </svg>
  </div>;
}
