"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ChartDot } from "./ChartDot";
import { Icon, studioCopy } from "./Studio";
import {snapshot,ratings} from "./feeds";
import {archiveFeed} from "./archive";
import {useDesk,Favorite} from "./desk";
import {playerKey} from "./profile";
import { matchesSearch } from "./search";
import { menuScrollRef } from "./menuScroll";
import { surfaceLabel, type Language } from "./view-labels";

const dimensions = ["Overall", "Hard", "Clay", "Grass"] as const;
const pageSize = 40;
type Dimension = typeof dimensions[number];
type Rating = [string, number, number | null, number | null, number | null];
export type Archive = {
  stateAsOf: string; divisor: number; current: Rating[]; seasons: Record<string, Rating[]>;
  peaks: Record<Dimension, [string, number, number, number][]>;
};

import translations from "./labels.json";

type Portrait = (name:string)=>ReactNode;
const initials = (name: string) => name.split(/\s+/).map(part => part[0]).slice(0, 2).join("");

export function useArchive(){
  const {revision}=useDesk();
  const [stale,setStale]=useState(false);
  const [data,setData] = useState<Archive|null>(null);
  const [failed,setFailed] = useState(false);
  const [attempt,setAttempt] = useState(0);

  useEffect(()=>{
    const request=new AbortController();
    const url="/data/elo-archive.json";
    const load=()=>snapshot(url,()=>fetch(url,{cache:"no-store",signal:AbortSignal.any([request.signal,AbortSignal.timeout(15000)])}),ratings,request.signal)
      .then(({data,stale})=>{if(!request.signal.aborted){setFailed(false);setStale(stale);setData(archiveFeed(data));}})
      .catch(()=>{if(!request.signal.aborted){setFailed(true);setStale(true);}});
    void load();
    window.addEventListener("online",load);
    return ()=>{request.abort();window.removeEventListener("online",load);};
  },[attempt,revision]);
  return {data,failed,stale,retry:()=>{setFailed(false);setAttempt(attempt+1);}};
}

export function Leaders({language,onOpen}:{language:Language;onOpen:()=>void}){
  const {player,t}=useDesk();
  const {data,failed,stale,retry}=useArchive();
  const labels=translations[language].elo;
  const leaders=data?.current.slice().sort((a,b)=>b[1]-a[1]).slice(0,5);
  return <section className="leaders">
    <h2><Icon name="rankings"/>{studioCopy[language][4]}<button onClick={onOpen}>{studioCopy[language][7]} <Icon name="right"/></button></h2>
    {!leaders?<p role="status">{failed?<button onClick={retry}>{labels.retry}</button>:labels.pending}</p>:
      <ol>{leaders.map(([name,value],i)=><li key={name}>
        <span>{i+1}</span><button className="leader-name" onClick={()=>player(name)}>{name} <Favorite mark name={name}/></button>
        <i aria-hidden="true"><i style={{width:value/leaders[0][1]*100+"%"}}/></i>
        <b>{Math.round(value)} <small>Elo</small></b>
      </li>)}</ol>} {stale&&<small>{t.cache}</small>}
  </section>;
}

export default function EloArchive({language,portrait}:{language:Language;portrait:Portrait}){
  const {t}=useDesk();
  const {data,failed,stale,retry}=useArchive();
  const labels=translations[language].elo;
  return <section className="fixture-column elo-archive elo-rankings">
    <h1 className="elo-ranking-heading"><span className="eyebrow"><Icon name="rankings"/> UMTennis</span>{studioCopy[language][4]}</h1>
    {stale&&<p>{t.cache}</p>}
    {!data?<div className="message-card" role="status">{failed?labels.failed:labels.pending}
      {failed&&<button className="showroom-cta" type="button" onClick={retry}>{labels.retry}</button>}
    </div>:<Rankings portrait={portrait} data={data} labels={labels} language={language}/>}
  </section>;
}

function Rankings({data,labels,language,portrait}:{portrait:Portrait;data:Archive;labels:typeof translations[Language]["elo"];language:Language}){
  const {t,player,liked}=useDesk();
  const [selected,setSelected]=useState("");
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
    {!query.trim()&&<div className="podium" aria-label={labels.podium}>{ranked.slice(0,3).map(r=><button className="focus-top" key={r.name} onClick={()=>player(r.name)} data-fav={liked(r.name)} data-monogram={initials(r.name)}>
      <span>#{r.rank}</span>
      <div className="analysis-player right"><div className="analysis-photo-zone">{portrait(r.name)}</div></div>
      <div><Favorite mark name={r.name}/><h2 lang="en">{r.name}</h2><strong>{Math.round(r.value)} Elo</strong>{r.year&&<small> · {r.year}</small>}</div>
    </button>)}</div>}
    <div className="standings">
    {focus&&<aside key={focus.name} className="focus" aria-live="polite">
      <div className="focus-top" data-initials={initials(focus.name)}>
        <span>#{focus.rank}</span>
        <div className="analysis-player right"><div className="analysis-photo-zone">{portrait(focus.name)}</div></div>
        <div><h2 lang="en">{focus.name}</h2><strong>{Math.round(focus.value)} Elo</strong>{focus.year&&<small> · {focus.year}</small>}</div>
      </div>
      <button className="profile-link" onClick={()=>player(focus.name)}>{t.player}<Icon name="right"/></button>
      <History key={dimension+period} season={Number(period)} data={data} name={focus.name} dimension={dimension} language={language}/>
    </aside>}
    <div className="elo-board">
      <div className="elo-board-toolbar">
        <h2 id="elo-standings-heading">{labels.standings}</h2>
        <label className="elo-search"><span className="elo-visually-hidden">{labels.search}</span><input type="search" placeholder={labels.search} value={query} onChange={event=>{setQuery(event.target.value);setLimit(pageSize);}}/></label>
      </div>
      {tableRows.length>0&&<table aria-labelledby="elo-standings-heading"><thead><tr><th scope="col">#</th><th scope="col">{labels.player}</th><th scope="col">Elo</th>{isPeak&&<th scope="col">{labels.peakYear}</th>}</tr></thead>
        <tbody>{tableRows.map(row=><tr key={row.name} data-fav={liked(row.name)} onMouseEnter={()=>setSelected(row.name)} onFocus={()=>setSelected(row.name)} data-rank={row.rank} data-rank-tier={row.rank<=3?["gold","silver","bronze"][row.rank-1]:row.rank<=10?"top-ten":undefined}><td><span className="elo-rank-chip">{row.rank}</span></td><th scope="row"><button onClick={()=>player(row.name)} data-current={row===focus}>{row.name} <Favorite name={row.name} mark/></button></th><td className="elo-row-rating">{Math.round(row.value)}<span className="elo-rating-unit" aria-hidden="true">Elo</span></td>{isPeak&&<td>{row.year}</td>}</tr>)}</tbody>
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
    <div ref={menuScrollRef} className="elo-filter-popover">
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

export function History({data,name,dimension,language,season}:{season:number;data:Archive;name:string;dimension:Dimension;language:Language}){
  const index=dimensions.indexOf(dimension)+1;
  const points=Object.entries(data.seasons).flatMap(([year,rows])=>{
    const value=(rows.find(row=>row[0]===name)??rows.find(row=>playerKey(row[0])===playerKey(name)))?.[index];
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
    <h3>{studioCopy[language][6]} · {dimension==="Overall"?translations[language].elo.overall:surfaceLabel(dimension,language)}</h3>
    <p>{current.year} · <b>{Math.round(current.value)} Elo</b></p>
    <svg viewBox="0 0 390 186" onPointerLeave={()=>setHover(undefined)} aria-label={studioCopy[language][6]}>
      {[high,(low+high)/2,low].map(tick=><g key={tick}><text x="0" y={y(tick)+4}>{tick}</text><line x1="48" x2="368" y1={y(tick)} y2={y(tick)}/></g>)}
      <polyline points={path}/>
      {points.map(({year,value},i)=><g key={year} onPointerEnter={()=>setHover(i)} tabIndex={0} role="img" aria-label={year+" · "+Math.round(value)+" Elo"} onFocus={()=>setHover(i)} onBlur={()=>setHover(undefined)}>
        {year===current.year ? <ChartDot x={x(year)} y={y(value)} /> : <circle cx={x(year)} cy={y(value)} r={3}/>}
        <circle cx={x(year)} cy={y(value)} r="10" opacity="0"/>
        {(i===0||i===points.length-1||year%5===0&&year-first.year>(last.year-first.year)*.2&&last.year-year>(last.year-first.year)*.2)&&<text x={x(year)} y="180" textAnchor="middle">{year}</text>}
      </g>)}
    </svg>
  </div>;
}
