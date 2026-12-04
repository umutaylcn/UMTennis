"use client";

import { useEffect, useState } from "react";
import { matchesSearch } from "./search";

const dimensions = ["Overall", "Hard", "Clay", "Grass"] as const;
type Dimension = typeof dimensions[number];
type Surface = Exclude<Dimension, "Overall">;
type Rating = [string, number, number | null, number | null, number | null];
type Archive = {
  stateAsOf: string; divisor: number; current: Rating[]; seasons: Record<string, Rating[]>;
  peaks: Record<Dimension, [string, number, number, number][]>;
};

const copy = {
  en: {
    current:"Current", peaks:"All-time peaks", season:"Season", player:"Player", surface:"Surface", scope:"Period", overall:"Overall",
    yearEnd:"Season-end Elo for players who competed that year. The latest season uses available data.",
    peakRule:"Each player’s highest recorded post-match Elo. Peak years can differ by surface.",
    currentRule:"Latest available UMTennis Elo for active players.", data:"Data through",
    simulator:"Choose a season-end snapshot or each player’s peak on the selected surface.",
    prime:"Surface peak",
    method:"50% overall Elo + 50% surface Elo. A cross-era simulation, not an ensemble prediction or a calibrated probability.",
    search:"Search player", more:"Show more", empty:"No ratings found.", peakYear:"Peak year",
    pending:"Loading Elo archive…", failed:"Elo archive could not load.", retry:"Try again", noSurface:"No recorded Elo on this surface for this selection.",
  },
  tr: {
    current:"Güncel", peaks:"Tüm zamanların zirvesi", season:"Sezon", player:"Oyuncu", surface:"Zemin", scope:"Dönem", overall:"Genel",
    yearEnd:"O yıl oynayan oyuncuların sezon sonu Elo’su. Son sezon için mevcut veriler kullanılır.",
    peakRule:"Her oyuncunun maç sonrası ulaştığı en yüksek Elo. Zirve sezonu zemine göre değişebilir.",
    currentRule:"Aktif oyuncuların son kaydedilen UMTennis Elo’su.", data:"Son veri",
    simulator:"Her oyuncu için ayrı ayrı sezon sonunu veya seçili zemindeki Elo zirvesini kullan.",
    prime:"Zemin zirvesi",
    method:"%50 genel Elo + %50 zemin Elo’su. Bu bir dönemler arası simülasyon; ensemble tahmini veya kalibre edilmiş kazanma olasılığı değil.",
    search:"Oyuncu ara", more:"Daha fazla göster", empty:"Rating bulunamadı.", peakYear:"Zirve sezonu",
    pending:"Elo arşivi yükleniyor…", failed:"Elo arşivi yüklenemedi.", retry:"Tekrar dene", noSurface:"Bu seçimde ilgili zemin için Elo kaydı yok.",
  },
};

export default function EloArchive({mode, language}:{mode:"rankings"|"time-machine";language:string}){
  const [data,setData] = useState<Archive|null>(null);
  const [failed,setFailed] = useState(false);
  const [attempt,setAttempt] = useState(0);
  const labels = language==="tr"?copy.tr:copy.en;
  useEffect(()=>{
    const request=new AbortController();
    fetch("/data/elo-archive.json",{signal:request.signal})
      .then(response=>{if(!response.ok)throw Error("Elo archive unavailable");return response.json() as Promise<Archive>;})
      .then(setData)
      .catch(()=>{if(!request.signal.aborted)setFailed(true);});
    return ()=>request.abort();
  },[attempt]);
  return <section className={`fixture-column elo-archive${mode==="rankings"?" elo-rankings":""}`}>
    {mode==="rankings"?<h1 className="elo-ranking-heading"><span className="elo-ranking-wordmark"><span>UM</span>Tennis</span> Elo Ranking</h1>:<div className="fixture-heading"><div>UMTennis Elo</div><h1>Time Machine</h1>
      {data&&<p>{labels.data}: {data.stateAsOf.slice(0,10)}</p>}
    </div>}
    {!data?<div className="message-card" role="status">{failed?labels.failed:labels.pending}
      {failed&&<button className="showroom-cta" type="button" onClick={()=>{setFailed(false);setAttempt(attempt+1);}}>{labels.retry}</button>}
    </div>:mode==="rankings"?<Rankings data={data} labels={labels}/>:<TimeMachine data={data} labels={labels}/>}
  </section>;
}

function Rankings({data,labels}:{data:Archive;labels:typeof copy.en}){
  const [period,setPeriod]=useState("current");
  const [dimension,setDimension]=useState<Dimension>("Overall");
  const [query,setQuery]=useState("");
  const [limit,setLimit]=useState(40);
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
  return <div className="elo-panel">
    <div className="elo-controls">
      <label>{labels.scope}<select value={period} onChange={event=>{setPeriod(event.target.value);setLimit(40);}}>
        <option value="current">{labels.current}</option><option value="peaks">{labels.peaks}</option>
        {Object.keys(data.seasons).reverse().map(year=><option key={year} value={year}>{year}</option>)}
      </select></label>
      <label>{labels.surface}<select value={dimension} onChange={event=>{setDimension(event.target.value as Dimension);setLimit(40);}}>
        {dimensions.map(key=><option key={key} value={key}>{key==="Overall"?labels.overall:key}</option>)}
      </select></label>
    </div>
    <table><thead><tr><th scope="col">#</th><th scope="col">{labels.player}</th><th scope="col">Elo</th>{isPeak&&<th scope="col">{labels.peakYear}</th>}</tr></thead>
      <tbody>{visible.slice(0,limit).map(row=><tr key={row.name} data-rank={row.rank} data-rank-tier={row.rank<=3?["gold","silver","bronze"][row.rank-1]:row.rank<=10?"top-ten":undefined}><td>{row.rank}</td><th scope="row">{row.name}</th><td>{Math.round(row.value)}</td>{isPeak&&<td>{row.year}</td>}</tr>)}</tbody>
    </table>
    {!visible.length&&<p role="status">{labels.empty}</p>}
    {visible.length>limit&&<button type="button" className="showroom-cta" onClick={()=>setLimit(limit+40)}>{labels.more}</button>}
    <div className="elo-ranking-footer">
      <label>{labels.search}<input type="search" value={query} onChange={event=>{setQuery(event.target.value);setLimit(40);}}/></label>
      <p>{isPeak?labels.peakRule:period==="current"?labels.currentRule:labels.yearEnd} <span>{labels.data}: {data.stateAsOf.slice(0,10)}.</span></p>
    </div>
  </div>;
}

function TimeMachine({data,labels}:{data:Archive;labels:typeof copy.en}){
  const years=Object.keys(data.seasons).reverse();
  const [leftYear,setLeftYear]=useState(data.seasons["2012"]?"2012":years[0]);
  const [rightYear,setRightYear]=useState(data.seasons["2016"]?"2016":years[0]);
  const [leftName,setLeftName]=useState("Roger Federer");
  const [rightName,setRightName]=useState("Rafael Nadal");
  const [surface,setSurface]=useState<Surface>("Clay");
  const index=dimensions.indexOf(surface)+1;
  const peakOptions=data.peaks[surface].slice().sort((a,b)=>a[0].localeCompare(b[0]));
  const sides=[
    {year:leftYear,setYear:setLeftYear,name:leftName,setName:setLeftName},
    {year:rightYear,setYear:setRightYear,name:rightName,setName:setRightName},
  ].map(side=>{
    const rows=side.year==="peak"?peakOptions.map(row=>row[0]):(data.seasons[side.year]??[]).map(row=>row[0]);
    const player=rows.includes(side.name)?side.name:"";
    const peak=side.year==="peak"?peakOptions.find(row=>row[0]===player):undefined;
    const season=peak?undefined:data.seasons[side.year]?.find(row=>row[0]===player);
    return {...side,rows,player,peakYear:peak?.[2],overall:peak?.[3]??season?.[1],surfaceElo:peak?.[1]??(season?.[index] as number|null|undefined)};
  });
  const [left,right]=sides;
  const probability=left.overall!=null&&right.overall!=null&&left.surfaceElo!=null&&right.surfaceElo!=null
    ? 100/(1+10**(((right.overall+right.surfaceElo)-(left.overall+left.surfaceElo))/(2*data.divisor))) : null;
  const formatted=probability==null?null:Math.round(probability*10)/10;
  return <div className="elo-panel">
    <p>{labels.simulator}</p>
    <div className="elo-duel">{sides.map((side,i)=><div className="elo-duel-player" key={i}>
      <label>{labels.season} {i+1}<select value={side.year} onChange={event=>side.setYear(event.target.value)}>
        <option value="peak">{labels.prime}</option>
        {years.map(year=><option key={year}>{year}</option>)}
      </select></label>
      <label>{labels.player} {i+1}<select value={side.player??""} onChange={event=>side.setName(event.target.value)}>
        {!side.player&&<option value="" disabled>—</option>}
        {side.rows.map(name=><option key={name}>{name}</option>)}
      </select></label>
      <div className="elo-duel-ratings"><span>{labels.overall} <b>{side.overall==null?"—":Math.round(side.overall)}</b></span><span>{surface} <b>{side.surfaceElo==null?"—":Math.round(side.surfaceElo)}</b></span>
        {side.peakYear&&<span>{labels.peakYear} <b>{side.peakYear}</b></span>}
      </div>
    </div>)}</div>
    <label className="elo-surface-pick">{labels.surface}<select value={surface} onChange={event=>setSurface(event.target.value as Surface)}>
      {dimensions.slice(1).map(key=><option key={key}>{key}</option>)}
    </select></label>
    {formatted==null?<p role="status">{labels.noSurface}</p>:<div className="elo-duel-result" aria-live="polite">
      <strong>{formatted.toFixed(1)}%</strong><span>VS</span><strong>{(100-formatted).toFixed(1)}%</strong>
      <div className="elo-duel-bar" aria-hidden="true"><i style={{width:`${formatted}%`}}/></div>
    </div>}
    <p>{labels.method}</p>
  </div>;
}
