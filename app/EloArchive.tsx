"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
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

export default function EloArchive({language}:{language:Language}){
  const [data,setData] = useState<Archive|null>(null);
  const [failed,setFailed] = useState(false);
  const [attempt,setAttempt] = useState(0);
  const labels = copy[language];
  useEffect(()=>{
    const request=new AbortController();
    fetch("/data/elo-archive.json",{signal:request.signal})
      .then(response=>{if(!response.ok)throw Error("Elo archive unavailable");return response.json() as Promise<Archive>;})
      .then(setData)
      .catch(()=>{if(!request.signal.aborted)setFailed(true);});
    return ()=>request.abort();
  },[attempt]);
  return <section className="fixture-column elo-archive elo-rankings">
    <h1 className="elo-ranking-heading"><span className="elo-ranking-wordmark"><span>UM</span>Tennis</span> {labels.heading}</h1>
    {!data?<div className="message-card" role="status">{failed?labels.failed:labels.pending}
      {failed&&<button className="showroom-cta" type="button" onClick={()=>{setFailed(false);setAttempt(attempt+1);}}>{labels.retry}</button>}
    </div>:<Rankings data={data} labels={labels} language={language}/>}
  </section>;
}

function Rankings({data,labels,language}:{data:Archive;labels:typeof copy[Language];language:Language}){
  const [period,setPeriod]=useState("current");
  const [dimension,setDimension]=useState<Dimension>("Overall");
  const [query,setQuery]=useState("");
  const [limit,setLimit]=useState(pageSize);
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
  const podium=query.trim()?[]:visible.slice(0,3);
  const tableRows=visible.slice(podium.length,limit);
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
    <div className="elo-board">
      <div className="elo-board-toolbar">
        <h2 id="elo-standings-heading">{labels.standings}</h2>
        <label className="elo-search"><span className="elo-visually-hidden">{labels.search}</span><input type="search" placeholder={labels.search} value={query} onChange={event=>{setQuery(event.target.value);setLimit(pageSize);}}/></label>
      </div>
      {podium.length>0&&(
        // eslint-disable-next-line jsx-a11y/no-redundant-roles -- Safari removes list semantics when list markers are hidden.
        <ol className="elo-podium" role="list" aria-label={labels.podium}>
          {podium.map(row=><li key={row.name} className="elo-podium-step" data-rank={row.rank} data-rank-tier={["gold","silver","bronze"][row.rank-1]}>
            <div className="elo-podium-name">{row.name}</div>
            <div className="elo-podium-rating"><strong>{Math.round(row.value)}</strong> <span>Elo</span></div>
            {isPeak&&<div className="elo-podium-season">{labels.peakYear} {row.year}</div>}
            <div className="elo-podium-base">
              <div className="elo-podium-front" aria-hidden="true">{row.rank}</div>
              <span className="elo-visually-hidden">{labels.places[row.rank-1]}</span>
            </div>
          </li>)}
        </ol>)}
      {tableRows.length>0&&<table aria-labelledby="elo-standings-heading"><thead><tr><th scope="col">#</th><th scope="col">{labels.player}</th><th scope="col">Elo</th>{isPeak&&<th scope="col">{labels.peakYear}</th>}</tr></thead>
        <tbody>{tableRows.map(row=><tr key={row.name} data-rank={row.rank} data-rank-tier={row.rank<=3?["gold","silver","bronze"][row.rank-1]:row.rank<=10?"top-ten":undefined}><td><span className="elo-rank-chip">{row.rank}</span></td><th scope="row">{row.name}</th><td className="elo-row-rating">{Math.round(row.value)}<span className="elo-rating-unit" aria-hidden="true">Elo</span></td>{isPeak&&<td>{row.year}</td>}</tr>)}</tbody>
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
