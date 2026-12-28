"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import {useSwipe} from "./swipe";
import {menuScrollRef} from "./menuScroll";
import {ComparisonRow} from "./ComparisonRow";
import {DayRail,Filters,PreviousMatches,Track,schedule} from "./Board";
import {DeskContext,Favorite,Bookmark,useLibrary,useStored} from "./desk";
import {Overlay} from "./Panels";
import {emptyFilter,filterMatches,identity} from "./filters";
import {dictionary} from "./labels";
import {snapshot,upcoming,previous} from "./feeds";
import { CAREER_METRICS } from "./match-stat-display";
import primeShowroom from "./prime-showroom-data.json";
import ShowroomPortrait from "./ShowroomPortrait";

import LoadingTennisBall from "./LoadingTennisBall";
import { Icon, Poster, Wordmark, studioCopy } from "./Studio";
import EloArchive, { Leaders } from "./EloArchive";
import { nextTournaments } from "./tournament-calendar";
import { sectionLabels, showroomRoundLabel, surfaceLabel, type Language } from "./view-labels";
import { comparisons, comparisonCopy, fullTest, position, roundingNote, ticks } from "./benchmarks";
import { ChartDot } from "./ChartDot";
import { visibleUpcomingMatches } from "../worker/upcoming-filter";

type View = "matches" | "previous" | "model" | "showroom" | "rankings";
type FormSummary = { matches:number; wins:number; losses:number; form:string; win_rate:number|null; aces:number|null; double_faults:number|null; service_points_won_pct:number|null; return_points_won_pct:number|null; break_points_saved_pct:number|null; };
type PlayerProfile = { atp_rank:number|null; elo:number; elo_rank:number|null; surface_elo:number; surface_elo_rank:number|null; last_5:FormSummary; last_10:FormSummary; surface_last_10:FormSummary; career:FormSummary; };
export type Match = { match_id:number; start_time_utc:string; schedule_precision?:"time"|"not_before"|"date_only"|"tba"; tournament_name:string; surface:string; round:string; p1_name:string; p2_name:string; p1_id:number|null; p2_id:number|null; p1_rank:number|null; p2_rank:number|null; p1_elo_rank:number|null; p2_elo_rank:number|null; match_strength:number; p1_win_probability:number; p2_win_probability:number; predicted_winner:string; confidence:number; confidence_label:string; };
type HeadToHead = { matches:number; p1_wins:number; p2_wins:number; surface_matches:number; p1_surface_wins:number; p2_surface_wins:number; };
export type Prediction = Match & { p1_win_probability:number; p2_win_probability:number; predicted_winner:string; confidence:number; confidence_label:string; h2h:HeadToHead; state_as_of_utc:string; p1_profile:PlayerProfile; p2_profile:PlayerProfile; };
import type {Result as PreviousMatch} from "./profile";

// Real model predictions for hypothetical fixtures, separate from the live feed.
type PrimeMatch = Prediction & {p1_season:number; p2_season:number; h2h_through_season:number};
const SHOWROOM_MATCHES:PrimeMatch[]=primeShowroom.matches.map(match=>({...match,schedule_precision:"date_only"}));
const primeMatchesById=new Map(SHOWROOM_MATCHES.map(match=>[match.match_id,match]));
const primeDescription={
  en:"Fantasy matchups scored by our ATP model using historical season-end or latest available form and Elo.",
  tr:"ATP modelimizin geçmiş sezon sonu ya da en son kaydedilen form ve Elo verileriyle tahmin ettiği hayal maçları.",
  fr:"Des duels fictifs évalués par notre modèle ATP avec la forme et l’Elo de fin de saison ou les dernières données disponibles.",
  es:"Duelos ficticios evaluados por nuestro modelo ATP con la forma y el Elo de fin de temporada o los datos más recientes.",
  de:"Fiktive Duelle, bewertet von unserem ATP-Modell mit früheren Saisonendwerten oder den neuesten verfügbaren Form- und Elo-Daten.",
  it:"Sfide immaginarie valutate dal nostro modello ATP con forma ed Elo di fine stagione o con gli ultimi dati disponibili.",
};

function TournamentPreview({nowMs,timezone,language}:{nowMs:number;timezone:string;language:Language}){
  const events=nextTournaments(nowMs,timezone);
  const words=dictionary(language,timezone);
  if(!events.length)return null;
  const title={en:"Upcoming tournaments",tr:"Yaklaşan turnuvalar",fr:"Prochains tournois",es:"Próximos torneos",de:"Nächste Turniere",it:"Prossimi tornei"}[language];
  const date=new Intl.DateTimeFormat(language==="en"?"en-GB":language,{day:"numeric",month:"short",timeZone:"UTC"});
  return <section className="tour-preview" aria-labelledby="tour-preview-title">
    <h2 id="tour-preview-title"><Icon name="matches"/>{title}<span>{events[0].date.slice(0,4)}</span></h2>
    <div className="tour-next" data-court={events[0].surface}>
      <span>{words.next} &nbsp; / &nbsp; {events[0].tier}</span>
      <strong lang="en">{events[0].name}</strong>
      <p><Icon name="matches"/>{words.date(events[0].date,{year:"numeric"},true)} <Icon name="court"/>{words.label(events[0].surface)}</p>
    </div>
    <ul>{events.slice(1).map(event=><li key={event.name}>
      <time dateTime={event.date}>{date.formatToParts(new Date(event.date)).filter(part=>part.type!=="literal").map(part=><span key={part.type} className={part.type}>{part.value}</span>)}</time>
      <div><strong>{event.name}</strong><small>{event.tier}</small></div>
      <span className={`surface-tag ${event.surface.toLowerCase()}`}><Icon name="court"/>{surfaceLabel(event.surface,language)}</span>
    </li>)}</ul>
  </section>;
}

function roundPresentation(round:string){
  const normalized=round.trim().toUpperCase();
  if(!normalized||normalized==="NAN"||normalized==="NONE"||normalized==="NULL")return{tier:"standard",label:"TBD"};
  if(normalized==="QF"||normalized.includes("QUARTER"))return{tier:"qf",label:"QF"};
  if(normalized==="SF"||normalized.includes("SEMI"))return{tier:"sf",label:"SF"};
  if(normalized==="F"||normalized==="FINAL")return{tier:"f",label:"F"};
  return{tier:"standard",label:round};
}

function MatchStrength({value,language="en"}:{value:number;language?:Language}){
  return <div className="match-strength" title={`${sectionLabels[language].strength}: ${value.toLocaleString(language,{minimumFractionDigits:1,maximumFractionDigits:1})} / 5`} aria-label={`${sectionLabels[language].strength}: ${value.toLocaleString(language,{minimumFractionDigits:1,maximumFractionDigits:1})} / 5`}><div aria-hidden="true">{[1,2,3,4,5].map(star=>{
    const fill=value-star;
    return <span className={fill>=0?"full":fill===-0.5?"half":"empty"} key={star}>★</span>;
  })}</div></div>;
}

const PLAYER_IMAGE_FALLBACKS:Record<number,string>={
  19:"https://media.prod.tennis.com/v1/tcf/images/headshots/cb77df64-7fd7-459a-923e-9b909d964f2d.png?fm=webp&q=80&w=1200",
  115:"https://images.prismic.io/fft-rg-site/ZksBuyol0Zci9Rk0_47931_J.FARIA.png?auto=format%2Ccompress&h=900&w=900",
  159:"https://media.prod.tennis.com/v1/tcf/images/players/cbd8af29-cab2-4410-9582-263360a24888/20260605_183838.png?fm=webp&q=80&w=1600",
  214:"https://images.prismic.io/fft-rg-site/b9f1ef94-f06f-429f-b65c-1241636299d4_20210605_PJ_MeridaAguilarDaniel_US.png?auto=compress%2Cformat&h=900&w=900",
  503:"https://media.prod.tennis.com/v1/tcf/images/players/10dca6c0-8a78-42aa-ab96-d112224897cc/20260604_214842.png?fm=webp&q=80&w=1600",
  511:"https://media.prod.tennis.com/v1/tcf/images/players/4ccc452d-a6f2-44d0-9a6c-929ed95b349f/20260605_182959.png?fm=webp&q=80&w=1600",
  539:"https://a.espncdn.com/combiner/i?img=%2Fi%2Fheadshots%2Ftennis%2Fplayers%2Ffull%2F2642.png&w=1200",
  652:"https://staticfanpage.akamaized.net/wp-content/uploads/sites/27/2025/07/Cobolli-casa-londra-1751443743207-1200x675.jpg",
  653:"https://a.espncdn.com/combiner/i?img=%2Fi%2Fheadshots%2Ftennis%2Fplayers%2Ffull%2F2651.png&w=1200",
  1002:"https://media.prod.tennis.com/v1/tcf/images/players/9f7109a5-ca31-43ac-9b9a-c529bcd38d36/20260604_215936.png?fm=webp&q=80&w=1600",
  8730:"https://longform.atptour.com/meet-the-nextgenatp-class-of-2024/assets/djEb5QgRVw/mensik-v-1080x1920.jpg",
};
const PLAYER_CUTOUT_IDS=new Set([2,5,6,7,9,15,18,19,23,27,31,33,37,64,68,73,93,94,101,105,109,115,117,132,140,159,163,164,173,175,176,177,179,183,189,193,197,198,204,214,224,225,229,233,234,236,397,399,401,411,445,447,472,480,494,503,511,521,523,527,533,536,539,576,578,604,623,652,653,658,659,664,670,678,840,842,844,878,941,990,1002,1041,1096,1104,1178,1179,1215,1253,1575,4872,6146,6316,7607,7638,8730,8745,9137,12825,13409,33875]);
// Provider IDs can change or be temporarily unavailable in a cached fixture.
// Resolve these locally prepared portraits by stable player name first.
const PLAYER_NAME_CUTOUTS:Record<string,string>={
  "Leo Borg":"leo-borg-action",
  "Elias Ymer":"elias-ymer-action",
  "Max Dahlin":"max-dahlin-action",
  "Pierre-Hugues Herbert":"176",
  "Borna Gojo":"140",
  "Clement Tabur":"175",
  "Clément Tabur":"175",
  "Moise Kouame":"533",
  "Moïse Kouamé":"533",
  "Pierluigi Basile":"pierluigi-basile",
  "Jan Kumstat":"jan-kumstat",
  "Darwin Blanch":"darwin-blanch",
  "Martin Landaluce":"15",
  "Joel Schwaerzler":"joel-schwaerzler",
  "Joel Schwärzler":"joel-schwaerzler",
  "Zangar Nurlanuly":"941",
  "David Goffin":"523",
  "Remy Bertola":"93",
  "Rémy Bertola":"93",
  "Mika Brunold":"mika-brunold-action",
  "Giovanni Mpetshi Perricard":"giovanni-mpetshi-perricard-action",
  "Clement Chidekh":"678",
  "Clément Chidekh":"678",
  "Camilo Ugo Carabelli":"472",
  "Carlos Taberner":"12825",
  "Corentin Moutet":"33",
  "Damir Dzumhur":"204",
  "Dane Sweeny":"842",
  "Facundo Diaz Acosta":"494",
  "Filip Misolic":"13409",
  "John Jeffrey Wolf":"623",
  "J.J. Wolf":"623",
  "J J Wolf":"623",
  "Marco Trungelliti":"164",
  "Roman Andres Burruchaga":"109",
  "Stan Wawrinka":"stan-wawrinka-wimbledon",
  "Jerome Kym":"jerome-kym",
  "Jérôme Kym":"jerome-kym",
  "Zachary Svajda":"198",
  "Dhakshineswar Suresh":"9137",
  "Quinn Vandecasteele":"604",
  "James Duckworth":"64",
  "Jan Choinski":"94",
  "Mees Rottgering":"7607",
  "Martin Damm":"5",
  "Abedallah Shelbayh":"401",
  "Sebastian Gorzny":"6316",
  "Cruz Hewitt":"4872",
  "Felix Balshaw":"1096",
  "Aleksandar Kovacevic":"189",
  "Hugo Grenier":"179",
  "Marcos Giron":"990",
  "Vit Kopriva":"6146",
  "Adam Walton":"159",
  "Jesper De Jong":"229",
  "Miomir Kecmanovic":"536",
  "Francisco Comesana":"521",
  "Adolfo Daniel Vallejo":"197",
  "Daniel Adolfo Vallejo":"197",
  "Mattia Bellucci":"225",
  "Timofey Skatov":"183",
  "T. Skatov":"183",
  "Max Schoenhaus":"1041",
  "Max Schönhaus":"1041",
  "Adrian Mannarino":"adrian-mannarino",
  "Aleksandar Vukic":"234",
  "Arthur Gea":"578",
  "Andrea Guerrieri":"105",
  "Coleman Chak Lam Wong":"193",
  "Coleman Wong":"193",
  "Dalibor Svrcina":"399",
  "Federico Cina":"33875",
  "Federico Cinà":"33875",
  "Francesco Passaro":"8745",
  "Harry Wendelken":"73",
  "Hugo Gaston":"233",
  "Jack Kennedy":"878",
  "Jacob Fearnley":"jacob-fearnley-action",
  "Lukas Neumayer":"lukas-neumayer-action",
  "Jurij Rodionov":"jurij-rodionov-action",
  "Lloyd Harris":"177",
  "Holger Rune":"holger-rune",
  "H. Rune":"holger-rune",
  "Nishesh Basavareddy":"447",
  "Rei Sakamoto":"163",
  "Shintaro Mochizuki":"1178",
  "Toby Samuel":"397",
  "Tomas Barrios Vera":"68",
  "Tomas Vera Barrios":"68",
  "Tristan Schoolkate":"117",
  "Zsombor Piros":"576",
  "Jia Hu":"7638",
  "Kyrian Jacquet":"1575",
  "Yi Zhou":"480",
  "Zhizhen Zhang":"445",
  "Yunchaokete Bu":"840",
  "Jie Cui":"670",
  "Nikoloz Basilashvili":"nikoloz-basilashvili",
  "Alexandre Muller":"alexandre-muller",
  "Alexandre Müller":"alexandre-muller",
  "Taro Daniel":"taro-daniel",
  "Ilia Simakin":"658",
  "Nicolas Mejia":"132",
  "Kimmer Coppejans":"101",
  "Pavel Kotov":"659",
  "Bernard Tomic":"1104",
};
function normalizedPortraitName(name:string){
  return name.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("en-US").replace(/[^a-z0-9]+/g," ").trim();
}
function portraitValue<T>(values:Record<string,T>,name:string):T|undefined{
  if(values[name]!==undefined)return values[name];
  const normalized=normalizedPortraitName(name);
  const matches=Object.entries(values).filter(([candidate])=>normalizedPortraitName(candidate)===normalized);
  const uniqueValues=[...new Set(matches.map(([,value])=>value))];
  return uniqueValues.length===1?uniqueValues[0]:undefined;
}
const TOP20_PLAYER_CUTOUTS:Record<string,string>={
  "Carlos Alcaraz":"carlos-alcaraz",
  "Jannik Sinner":"jannik-sinner",
  "Alexander Zverev":"alexander-zverev",
  "Novak Djokovic":"novak-djokovic",
  "Arthur Fils":"arthur-fils",
  "Rafael Jodar":"rafael-jodar",
  "Taylor Fritz":"taylor-fritz-clean",
  "Casper Ruud":"casper-ruud",
  "Felix Auger Aliassime":"felix-auger-aliassime",
  "Felix Auger-Aliassime":"felix-auger-aliassime",
  "Lorenzo Musetti":"lorenzo-musetti",
  "Jack Draper":"jack-draper",
  "Frances Tiafoe":"frances-tiafoe",
  "Tommy Paul":"tommy-paul",
  "Alex De Minaur":"alex-de-minaur",
  "Alex de Minaur":"alex-de-minaur",
  "Brandon Nakashima":"brandon-nakashima",
  "Daniil Medvedev":"daniil-medvedev",
  "Learner Tien":"learner-tien",
  "Jakub Mensik":"jakub-mensik-action",
  "Sebastian Korda":"sebastian-korda",
  "Jiri Lehecka":"jiri-lehecka",
};
const TOP40_PLAYER_CUTOUTS:Record<string,string>={
  "Hyeon Chung":"hyeon-chung",
  "Grigor Dimitrov":"grigor-dimitrov",
  "Joao Fonseca":"joao-fonseca",
  "Ben Shelton":"ben-shelton",
  "Flavio Cobolli":"flavio-cobolli",
  "Alejandro Davidovich Fokina":"alejandro-davidovich-fokina",
  "A. Davidovich Fokina":"alejandro-davidovich-fokina",
  "Andrey Rublev":"andrey-rublev",
  "Alexander Bublik":"alexander-bublik",
  "Nick Kyrgios":"nick-kyrgios",
  "Thiago Agustin Tirante":"thiago-agustin-tirante",
  "Tomas Machac":"tomas-machac",
  "Nuno Borges":"nuno-borges",
  "Cameron Norrie":"cameron-norrie",
  "Francisco Cerundolo":"francisco-cerundolo",
  "Thanasi Kokkinakis":"thanasi-kokkinakis",
  "Kei Nishikori":"kei-nishikori",
  "K. Nishikori":"kei-nishikori",
  "Stefanos Tsitsipas":"stefanos-tsitsipas",
  "Hubert Hurkacz":"hubert-hurkacz",
  "Matteo Berrettini":"matteo-berrettini",
  "Quentin Halys":"quentin-halys",
  "Alex Michelsen":"alex-michelsen",
  "Luciano Darderi":"luciano-darderi",
};
const TOP60_PLAYER_CUTOUTS:Record<string,string>={
  "Michael Mmoh":"michael-mmoh",
  "Yannick Hanfmann":"yannick-hanfmann",
  "Alexander Blockx":"alexander-blockx",
  "Alex Molcan":"alex-molcan",
  "Alex Molčan":"alex-molcan",
  "Jordan Thompson":"jordan-thompson",
  "Mariano Navone":"mariano-navone",
  "Daniel Merida Aguilar":"daniel-merida-aguilar",
  "Valentin Vacherot":"valentin-vacherot",
  "Kamil Majchrzak":"kamil-majchrzak",
  "Ugo Humbert":"ugo-humbert",
  "U. Humbert":"ugo-humbert",
  "Botic Van De Zandschulp":"botic-van-de-zandschulp",
  "Botic van de Zandschulp":"botic-van-de-zandschulp",
  "Alejandro Tabilo":"alejandro-tabilo",
  "Denis Shapovalov":"denis-shapovalov",
  "Benjamin Bonzi":"benjamin-bonzi",
  "Marin Cilic":"marin-cilic",
  "Sebastian Baez":"sebastian-baez",
  "Sebastián Báez":"sebastian-baez",
  "S. Baez":"sebastian-baez",
  "Arthur Rinderknech":"arthur-rinderknech",
  "Jaume Munar":"jaume-munar",
};
const TOP80_PLAYER_CUTOUTS:Record<string,string>={
  "Jan Lennard Struff":"jan-lennard-struff",
  "Jan-Lennard Struff":"jan-lennard-struff",
  "Zizou Bergs":"zizou-bergs",
  "Terence Atmane":"terence-atmane",
  "Yoshihito Nishioka":"yoshihito-nishioka",
  "Fabian Marozsan":"fabian-marozsan",
  "Juncheng Shang":"juncheng-shang",
  "Hamad Medjedovic":"hamad-medjedovic",
  "Arthur Fery":"arthur-fery",
  "Daniel Altmaier":"daniel-altmaier",
  "Raphael Collignon":"raphael-collignon",
  "Reilly Opelka":"reilly-opelka",
  "Arthur Cazaux":"arthur-cazaux",
  "Dino Prizmic":"dino-prizmic",
  "Tallon Griekspoor":"tallon-griekspoor",
  "Yibing Wu":"yibing-wu",
  "Karen Khachanov":"karen-khachanov",
  "Roman Safiullin":"roman-safiullin",
  "Daniel Evans":"daniel-evans",
  "Alexei Popyrin":"alexei-popyrin",
  "Juan Manuel Cerundolo":"juan-manuel-cerundolo",
};
const TOP100_PLAYER_CUTOUTS:Record<string,string>={
  "Marton Fucsovics":"marton-fucsovics",
  "Gael Monfils":"gael-monfils",
  "Jenson Brooksby":"jenson-brooksby",
  "Gabriel Diallo":"gabriel-diallo",
  "Pablo Carreno Busta":"pablo-carreno-busta",
  "Pablo Carreno-Busta":"pablo-carreno-busta",
  "Ignacio Buse":"ignacio-buse",
  "Jaime Faria":"jaime-faria",
  "Eliot Spizzirri":"eliot-spizzirri",
  "Luca Van Assche":"luca-van-assche",
  "Luca van Assche":"luca-van-assche",
  "Lorenzo Sonego":"lorenzo-sonego",
  "Tomas Martin Etcheverry":"tomas-martin-etcheverry",
  "Yosuke Watanuki":"yosuke-watanuki",
  "Alexander Shevchenko":"alexander-shevchenko",
  "Thiago Seyboth Wild":"thiago-seyboth-wild",
  "Matteo Arnaldi":"matteo-arnaldi",
  "Rinky Hijikata":"rinky-hijikata",
  "Dominic Stricker":"dominic-stricker",
  "Soon Woo Kwon":"soon-woo-kwon",
  "Titouan Droguet":"titouan-droguet",
  "Ethan Quinn":"ethan-quinn",
};
const PLAYER_PHOTO_HOME_SIDE:Record<string,"left"|"right">={
  "Moise Kouame":"right",
  "Remy Bertola":"right",
  "Rémy Bertola":"right",
  "Clement Chidekh":"right",
  "Clément Chidekh":"right",
  "Rei Sakamoto":"right",
  "Nishesh Basavareddy":"right",
  "Facundo Diaz Acosta":"right",
  "Zangar Nurlanuly":"right",
  "Stan Wawrinka":"right",
  "Jerome Kym":"left",
  "Jérôme Kym":"left",
  "Jurij Rodionov":"right",
  "Ilia Simakin":"left",
  "Nicolas Mejia":"left",
  "Kimmer Coppejans":"left",
  "Pavel Kotov":"right",
  "Bernard Tomic":"right",
  "Nikoloz Basilashvili":"left",
  "Arthur Gea":"right",
  "Michael Zheng":"right",
  "Dhakshineswar Suresh":"right",
  "Quinn Vandecasteele":"left",
  "James Duckworth":"right",
  "Jan Choinski":"left",
  "Mees Rottgering":"left",
  "Martin Damm":"left",
  "Abedallah Shelbayh":"left",
  "Sebastian Gorzny":"left",
  "Felix Balshaw":"left",
  "Aleksandar Kovacevic":"right",
  "Hugo Grenier":"left",
  "Giovanni Mpetshi Perricard":"right",
  "Cruz Hewitt":"left",
  "Sho Shimabukuro":"left",
  "Miomir Kecmanovic":"right",
  "Martin Landaluce":"right",
  "Mattia Bellucci":"left",
  "Adrian Mannarino":"right",
  "Francisco Comesana":"left",
  "Adolfo Daniel Vallejo":"left",
  "Daniel Adolfo Vallejo":"left",
  "Darwin Blanch":"right",
  "Valentin Royer":"left",
  "Marcos Giron":"left",
  "Vit Kopriva":"left",
  "Adam Walton":"left",
  "Camilo Ugo Carabelli":"left",
  "Jia Hu":"right",
  "Kyrian Jacquet":"right",
  "Yi Zhou":"right",
  "Zhizhen Zhang":"left",
  "Yunchaokete Bu":"left",
  "Jie Cui":"left",
  "Jesper De Jong":"right",
  "Jannik Sinner":"left",
  "Carlos Alcaraz":"right",
  "Novak Djokovic":"left",
  "Alexander Zverev":"right",
  "Arthur Fils":"right",
  "Rafael Jodar":"right",
  "Casper Ruud":"right",
  "Taylor Fritz":"right",
  "Lorenzo Musetti":"right",
  "Felix Auger Aliassime":"right",
  "Felix Auger-Aliassime":"right",
  "Frances Tiafoe":"right",
  "Jack Draper":"left",
  "Tommy Paul":"left",
  "Alex De Minaur":"right",
  "Alex de Minaur":"right",
  "Brandon Nakashima":"left",
  "Daniil Medvedev":"left",
  "Jakub Mensik":"left",
  "Learner Tien":"right",
  "Sebastian Korda":"left",
  "Jiri Lehecka":"right",
  "Hyeon Chung":"left",
  "Grigor Dimitrov":"left",
  "Ben Shelton":"left",
  "Joao Fonseca":"left",
  "Flavio Cobolli":"right",
  "Alejandro Davidovich Fokina":"right",
  "Alexander Bublik":"left",
  "Andrey Rublev":"right",
  "Thiago Agustin Tirante":"left",
  "Nick Kyrgios":"right",
  "Nuno Borges":"right",
  "Tomas Machac":"left",
  "Leo Borg":"left",
  "Cameron Norrie":"left",
  "Francisco Cerundolo":"left",
  "Thanasi Kokkinakis":"left",
  "Kei Nishikori":"right",
  "Hubert Hurkacz":"left",
  "Stefanos Tsitsipas":"left",
  "Matteo Berrettini":"left",
  "Quentin Halys":"right",
  "Alex Michelsen":"right",
  "Luciano Darderi":"left",
  "Michael Mmoh":"right",
  "Yannick Hanfmann":"right",
  "Alexander Blockx":"left",
  "Alex Molcan":"right",
  "Alex Molčan":"right",
  "Jordan Thompson":"left",
  "Mariano Navone":"left",
  "Valentin Vacherot":"right",
  "Kamil Majchrzak":"left",
  "Ugo Humbert":"right",
  "Botic Van De Zandschulp":"left",
  "Botic van de Zandschulp":"left",
  "Alejandro Tabilo":"left",
  "Denis Shapovalov":"right",
  "Benjamin Bonzi":"right",
  "Marin Cilic":"left",
  "Sebastian Baez":"right",
  "Sebastián Báez":"right",
  "S. Baez":"right",
  "Arthur Rinderknech":"left",
  "Jaume Munar":"right",
  "Jan Lennard Struff":"left",
  "Jan-Lennard Struff":"left",
  "Zizou Bergs":"right",
  "Terence Atmane":"left",
  "Yoshihito Nishioka":"left",
  "Fabian Marozsan":"left",
  "Juncheng Shang":"right",
  "Hamad Medjedovic":"left",
  "Arthur Fery":"right",
  "Daniel Altmaier":"left",
  "Raphael Collignon":"left",
  "Reilly Opelka":"left",
  "Arthur Cazaux":"right",
  "Dino Prizmic":"left",
  "Tallon Griekspoor":"left",
  "Yibing Wu":"left",
  "Juan Manuel Cerundolo":"right",
  "Karen Khachanov":"right",
  "Roman Safiullin":"right",
  "Daniel Evans":"left",
  "Alexei Popyrin":"left",
  "Marton Fucsovics":"left",
  "Gael Monfils":"left",
  "Jenson Brooksby":"left",
  "Gabriel Diallo":"left",
  "Pablo Carreno Busta":"left",
  "Ignacio Buse":"left",
  "Jaime Faria":"right",
  "Eliot Spizzirri":"right",
  "Luca Van Assche":"left",
  "Lorenzo Sonego":"left",
  "Tomas Martin Etcheverry":"left",
  "Yosuke Watanuki":"right",
  "Alexander Shevchenko":"left",
  "Thiago Seyboth Wild":"right",
  "Matteo Arnaldi":"right",
  "Rinky Hijikata":"right",
  "Dominic Stricker":"right",
  "Soon Woo Kwon":"left",
  "Titouan Droguet":"right",
  "Ethan Quinn":"left",
};
const PLAYER_PORTRAIT_SCALE:Record<string,"108"|"109"|"110"|"1143"|"115"|"117"|"118"|"120"|"121"|"127"|"130"|"133"|"1333"|"140"|"140plain"|"143"|"145"|"150"|"157"|"160"|"164"|"166"|"169"|"176"|"177"|"180"|"182"|"183"|"186"|"192"|"200"|"220"|"224"|"240"|"242">={
  "Leo Borg":"120",
  "Max Dahlin":"130",
  "Luciano Darderi":"160",
  "Daniel Merida Aguilar":"110",
  "Tomas Machac":"1333",
  "Alejandro Davidovich Fokina":"1143",
  "Quentin Halys":"1143",
  "Matteo Berrettini":"176",
  "Stan Wawrinka":"160",
  "Daniil Medvedev":"110",
  "Carlos Alcaraz":"110",
  "Jakub Mensik":"110",
  "Nikoloz Basilashvili":"110",
  "Francisco Cerundolo":"120",
  "Pierre-Hugues Herbert":"145",
  "Borna Gojo":"242",
  "Clement Tabur":"242",
  "Clément Tabur":"242",
  "Zangar Nurlanuly":"220",
  "Mattia Bellucci":"110",
  "Casper Ruud":"110",
  "Max Schoenhaus":"120",
  "Max Schönhaus":"120",
  "Adolfo Daniel Vallejo":"110",
  "Daniel Adolfo Vallejo":"110",
  "Valentin Royer":"200",
  "Marcos Giron":"240",
  "Martin Landaluce":"180",
  "Vit Kopriva":"200",
  "Miomir Kecmanovic":"200",
  "Sho Shimabukuro":"220",
  "Nicolas Mejia":"220",
  "Kimmer Coppejans":"220",
  "Pavel Kotov":"220",
  "Bernard Tomic":"220",
  "Marco Trungelliti":"186",
  "Dhakshineswar Suresh":"182",
  "Quinn Vandecasteele":"133",
  "James Duckworth":"130",
  "Jan Choinski":"130",
  "Mees Rottgering":"120",
  "Martin Damm":"109",
  "Abedallah Shelbayh":"109",
  "Sebastian Gorzny":"130",
  "Hugo Grenier":"108",
  "Adam Walton":"110",
  "Arthur Fils":"121",
  "Jerome Kym":"120",
  "Jérôme Kym":"120",
  "Rafael Jodar":"220",
  "Jurij Rodionov":"180",
  "Holger Rune":"130",
  "H. Rune":"130",
  "Michael Zheng":"115",
  "Michael Mmoh":"110",
  "Yannick Hanfmann":"110",
  "Jordan Thompson":"110",
  "Denis Shapovalov":"110",
  "Benjamin Bonzi":"118",
  "Novak Djokovic":"120",
  "Sebastian Korda":"120",
  "Mariano Navone":"109",
  "Jaume Munar":"120",
  "Alexander Blockx":"130",
  "Alex Molcan":"130",
  "Alex Molčan":"130",
  "Valentin Vacherot":"130",
  "Kamil Majchrzak":"130",
  "Ugo Humbert":"130",
  "Sebastian Baez":"143",
  "Sebastián Báez":"143",
  "S. Baez":"143",
  "Adrian Mannarino":"130",
  "Yunchaokete Bu":"192",
  "Arthur Rinderknech":"130",
  "Hyeon Chung":"140",
  "Jan Lennard Struff":"127",
  "Jan-Lennard Struff":"127",
  "Zizou Bergs":"127",
  "Dino Prizmic":"117",
  "Terence Atmane":"169",
  "Yoshihito Nishioka":"183",
  "Hamad Medjedovic":"157",
  "Arthur Fery":"157",
  "Daniel Altmaier":"157",
  "Raphael Collignon":"157",
  "Reilly Opelka":"166",
  "Juncheng Shang":"150",
  "Yibing Wu":"150",
  "Roman Safiullin":"164",
  "Daniel Evans":"150",
  "Marton Fucsovics":"140plain",
  "Lorenzo Sonego":"140plain",
  "Ethan Quinn":"140plain",
  "Gael Monfils":"110",
  "Jenson Brooksby":"121",
  "Ignacio Buse":"121",
  "Rinky Hijikata":"110",
  "Soon Woo Kwon":"110",
  "Gabriel Diallo":"164",
  "Eliot Spizzirri":"177",
  "Alexander Shevchenko":"110",
  "Thiago Seyboth Wild":"164",
  "Dominic Stricker":"177",
};
const PLAYER_PORTRAIT_SHIFT:Record<string,number|string>={
  "Jerome Kym":"-40px",
  "Jérôme Kym":"-40px",
  "Holger Rune":"-20px",
  "H. Rune":"-20px",
  "Clement Tabur":"-20px",
  "Clément Tabur":"-20px",
  "Michael Zheng":"-30px",
  "Quinn Vandecasteele":"70px",
  "Martin Damm":"5px",
  "Abedallah Shelbayh":"5px",
  "Michael Mmoh":8,
  "Yannick Hanfmann":5,
  "Alexander Blockx":22,
  "Alex Molcan":16,
  "Alex Molčan":16,
  "Jordan Thompson":5,
  "Mariano Navone":14,
  "Daniel Merida Aguilar":8,
  "Valentin Vacherot":20,
  "Kamil Majchrzak":22,
  "Ugo Humbert":12,
  "Denis Shapovalov":5,
  "Benjamin Bonzi":9,
  "Sebastian Baez":28,
  "Sebastián Báez":28,
  "S. Baez":28,
  "Adrian Mannarino":"130px",
  "Arthur Rinderknech":20,
  "Jaume Munar":16,
  "Gabriel Diallo":"5px",
};
const PLAYER_MOBILE_PORTRAIT_SCALE:Record<string,"160"|"200">={
  "Rafael Jodar":"200",
  "Jurij Rodionov":"160",
};

function probabilityTone(value:number):CSSProperties{
  return {color:value>.5?"var(--accent)":"var(--muted)"};
}

function PlayerPortrait({id,name,side}:{id:number|null;name:string;side:"left"|"right"}){
  const fallback=id?PLAYER_IMAGE_FALLBACKS[id]:undefined;
  const top20Slug=portraitValue(TOP20_PLAYER_CUTOUTS,name);
  const top40Slug=portraitValue(TOP40_PLAYER_CUTOUTS,name);
  const top60Slug=portraitValue(TOP60_PLAYER_CUTOUTS,name);
  const top80Slug=portraitValue(TOP80_PLAYER_CUTOUTS,name);
  const top100Slug=portraitValue(TOP100_PLAYER_CUTOUTS,name);
  const nameCutout=portraitValue(PLAYER_NAME_CUTOUTS,name);
  const portraitScale=portraitValue(PLAYER_PORTRAIT_SCALE,name);
  const boundedPortrait=nameCutout==="225"||nameCutout==="1041"||nameCutout==="175"||name==="Marcos Giron"||["francisco cerundolo","martin landaluce"].includes(normalizedPortraitName(name));
  const mobilePortraitScale=portraitValue(PLAYER_MOBILE_PORTRAIT_SCALE,name);
  const portraitShift=portraitValue(PLAYER_PORTRAIT_SHIFT,name)??0;
  const portraitStyle=portraitShift?({"--portrait-shift":typeof portraitShift==="number"?`${portraitShift}%`:portraitShift} as CSSProperties):undefined;
  const homeSide=portraitValue(PLAYER_PHOTO_HOME_SIDE,name);
  const shouldMirror=homeSide!=null&&homeSide!==side;
  const sources=[
    ...(top20Slug?[`/players/cutouts/top20/${top20Slug}.png${top20Slug==="rafael-jodar"?"?v=action-oct25":top20Slug==="casper-ruud"?"?v=usopen-action-nov6":""}`]:[]),
    ...(top40Slug?[`/players/cutouts/top40/${top40Slug}.png${top40Slug==="francisco-cerundolo"?"?v=real-photo-oct19":top40Slug==="quentin-halys"?"?v=wimbledon-real-nov5":["alejandro-davidovich-fokina","stefanos-tsitsipas"].includes(top40Slug)?"?v=edge-clean-nov3b":["luciano-darderi","tomas-machac","matteo-berrettini","andrey-rublev"].includes(top40Slug)?"?v=real-photo-nov2":""}`]:[]),
    ...(top60Slug?[`/players/cutouts/top60/${top60Slug}.png${top60Slug==="daniel-merida-aguilar"?"?v=real-photo-nov2b":""}`]:[]),
    ...(top80Slug?[`/players/cutouts/top80/${top80Slug}.png?v=griekspoor2`]:[]),
    ...(top100Slug?[`/players/cutouts/top100/${top100Slug}.png?v=top100-5`]:[]),
    ...(nameCutout?[`/players/cutouts/${nameCutout}.png?v=${nameCutout==="stan-wawrinka-wimbledon"?"face-action-oct25":nameCutout==="jurij-rodionov-action"?"action-oct25b":nameCutout==="527"||nameCutout==="jerome-kym"?"action-oct25":["140","175","176"].includes(nameCutout)?"real-photo-oct19":["225","183","1041"].includes(nameCutout)?"real-photo-oct17":"sourced-34b67e4"}`]:[]),
    ...(id&&PLAYER_CUTOUT_IDS.has(id)?[`/players/cutouts/${id}.png?v=${[140,175,176].includes(id)?"real-photo-oct19":[225,183,1041].includes(id)?"real-photo-oct17":"sourced-34b67e4"}`]:[]),
    ...(id&&id!==19?[`/players/${id}.jpg`]:[]),
    ...(fallback?[fallback]:[]),
  ];
  const playerKey=`${id??"unknown"}|${name}`;
  const [failedSources,setFailedSources]=useState<Record<string,number>>({});
  const sourceIndex=failedSources[playerKey]??0;
  const failCurrentSource=()=>setFailedSources(current=>({
    ...current,
    [playerKey]:(current[playerKey]??0)+1,
  }));
  const source=sources[sourceIndex]??null;
  return <div className={`portrait-shell ${side}${portraitScale?` portrait-scale-${portraitScale}`:""}${boundedPortrait?" portrait-bounded":""}${mobilePortraitScale?` portrait-mobile-scale-${mobilePortraitScale}`:""}${nameCutout==="jerome-kym"?" portrait-mobile-kym":""}${normalizedPortraitName(name)==="adrian mannarino"?" portrait-mobile-mannarino":""}${shouldMirror?" portrait-mirrored":""}`} style={portraitStyle}>
    {source?<>
      {/* Fallback URLs can be remote and must advance on load errors. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={source} alt={name} onError={failCurrentSource}/>
    </>:<div className="player-silhouette" aria-label={`${name} silhouette`}><span/><i/></div>}
  </div>;
}

function rankingPortrait(name:string){
  const current=<PlayerPortrait id={null} name={name} side="right"/>;
  const historic=SHOWROOM_MATCHES.find(m=>
    (m.p1_name===name&&m.p1_season<2020)||(m.p2_name===name&&m.p2_season<2020));
  if(!historic||portraitValue(TOP20_PLAYER_CUTOUTS,name)||portraitValue(PLAYER_NAME_CUTOUTS,name))return current;
  const season=historic.p1_name===name?historic.p1_season:historic.p2_season;
  return <ShowroomPortrait name={name} season={season} side="right" matchPortrait={current}/>;
}

function duelPortraits(match:Match){
  const scenario=primeMatchesById.get(match.match_id);
  return (["left","right"] as const).map(side=>{
    const player=side==="left"?"p1":"p2";
    const name=match[`${player}_name`];
    const current=<PlayerPortrait name={name} id={match[`${player}_id`]} side={side}/>;
    return <span className={`analysis-player ${side}`} key={side}><span className="analysis-photo-zone">
      {scenario?<ShowroomPortrait name={name} season={scenario[`${player}_season`]} side={side} matchPortrait={current}/>:current}
    </span></span>;
  });
}

function FormDots({form}:{form:string}){return <div className="form-dots">{form?form.split("").map((result,index)=><span className={result==="W"?"win":result==="L"?"loss":"neutral"} key={`${result}-${index}`}>{result}</span>):<em>—</em>}</div>;}

function FormComparisonRow({label,left,right}:{label:string;left:FormSummary;right:FormSummary}){
  return <div className="form-comparison-row"><div><FormDots form={left.form}/><small>{left.wins}–{left.losses}</small></div><span>{label}</span><div><FormDots form={right.form}/><small>{right.wins}–{right.losses}</small></div></div>;
}

type SelectOption={value:string;label:string};
function CustomSelect({label,value,options,onChange,className=""}:{label:string;value:string;options:SelectOption[];onChange:(value:string)=>void;className?:string}){
  const [open,setOpen]=useState(false);
  const root=useRef<HTMLDivElement>(null);
  const selected=options.find(option=>option.value===value)??options[0];
  useEffect(()=>{
    function close(event:PointerEvent){if(root.current&&!root.current.contains(event.target as Node))setOpen(false);}
    function escape(event:KeyboardEvent){if(event.key==="Escape")setOpen(false);}
    document.addEventListener("pointerdown",close);document.addEventListener("keydown",escape);
    return()=>{document.removeEventListener("pointerdown",close);document.removeEventListener("keydown",escape);};
  },[]);
  return <div className={`control-field ${className} ${open?"is-open":""}`} ref={root}>
    <button type="button" aria-haspopup="listbox" aria-expanded={open} onClick={()=>setOpen(current=>!current)}>{className==="language-field"?<Icon name="globe"/>:className==="timezone-field"?<Icon name="clock"/>:null}<span className="control-label">{label}</span><b>{selected.label}</b><i aria-hidden="true"/></button>
    {open&&<div ref={menuScrollRef} className="custom-options" role="listbox" aria-label={label}>{options.map(option=><button type="button" role="option" aria-selected={option.value===value} className={option.value===value?"selected":""} key={option.value} onClick={()=>{onChange(option.value);setOpen(false);}}><span>{option.label}</span>{option.value===value&&<b>✓</b>}</button>)}</div>}
  </div>;
}

function BenchmarkChart({language, matches, test}: {language: Language; matches: string; test: string}) {
  const copy = comparisonCopy[language];
  const decimal = new Intl.NumberFormat(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return <section className="model-block model-bench">
    <div className="block-heading"><span>01</span><div>
      <small>{test} · 2023–2025</small><h2>{copy[0]}</h2>
    </div></div>
    <div className="bench-pairs">
      {comparisons.map(({label, total, low, high, lift, extra, start, span}) => (
        <article key={label}>
          <header>
            <strong>+{decimal.format(lift)} {copy[3]}</strong>
          </header>
          <div className="bench-values">
            <span>{copy[label]}<b>{decimal.format(low)}%</b></span>
            <span>UMTennis<b>{decimal.format(high)}%</b></span>
          </div>
          <div className="bench-track" aria-hidden="true">
            {ticks.map(tick => <span key={tick} style={{left: position(tick) + "%"}}>{tick}%</span>)}
            <i style={{left: start + "%", width: span + "%"}}><b className="glow-dot" /></i>
          </div>
          <div className="bench-gain">
            <span><Icon name="rankings"/><b>+{extra}</b>{copy[5]}</span>
            <small>{total.toLocaleString(language)} {matches}</small>
          </div>
        </article>
      ))}
    </div>
    <p>{copy[4]} {roundingNote[language]}</p>
  </section>;
}

function ModelDetails({language}:{language:Language}){
  const m={
    tr:{featureGeneral:"Genel Elo farkı",featureSurface:"Zemin Elo farkı",featurePoints:"ATP puanı farkı",featureRank:"ATP sıralama farkı",featureTournament:"Turnuvadaki oyun performansı",heroLead:"Geçmişten öğrenir.",heroEm:"Maçtan önce",heroTail:" tahmin eder.",heroIntro:"ATP maç geçmişini, oyuncu güçlerini ve maç öncesinde bilinen koşulları birleştiren bir makine öğrenmesi modeli.",matches:"maç",rankingQuality:"Tahmin ayırt etme gücü",probabilityQuality:"Olasılık kalitesi",architecture:"MODEL YAPISI",perspectives:"İki model, tek olasılık",xgb:"Veriler arasındaki karmaşık ilişkileri ve eşikleri yakalar.",logistic:"Daha istikrarlı bir olasılık tahmini üretir.",final:"İki modelin ağırlıklı ortalaması. Her oyuncu için toplam %100.",neverFuture:"Model geleceği asla görmez",raw:"HAM ATP MAÇI",clean:"TEMİZ MAÇ",invalid:"Geçersiz sonuçlar çıkarıldı",untouched:"DOKUNULMAMIŞ TEST",leakage:"Her özellik yalnızca maçtan önceki bilgilerle hesaplanır.",leakageDetail:"Bir maçın sonucu; aynı maçın Elo, form, H2H veya turnuva içi performansına hiçbir zaman sızmaz.",charts:"PERFORMANCE GRAFİKLERİ",consistent:"Model zaman içinde ne kadar tutarlı?",yearly:"YILLIK FINAL TEST",accuracyYear:"Yıllara göre isabet",partial:"* 2026 verisi sezonun şu ana kadar tamamlanan bölümünü kapsar.",drives:"Tahmini en çok ne etkiliyor?",importanceNote:"Çubuklar her özelliğin XGBoost tahminlerine göreli katkısını gösterir.",confidenceAnalysis:"GÜVEN ANALİZİ",confidenceTitle:"Güven eşiği yükseldikçe isabet artıyor",minimum:"Güven eşiği",accuracy:"İsabet",coverage:"Kapsama",calibration:"Modelin verdiği olasılık ile gerçek sonuç oranı birbirine çok yakın.",guarantee:"Tahmin, garanti değildir.",disclaimer:" UMTennis olasılık üretir; sakatlık, son dakika çekilmesi ve maç sırasında oluşan koşulları bilemez."},
    en:{featureGeneral:"General Elo difference",featureSurface:"Surface Elo difference",featurePoints:"ATP ranking points difference",featureRank:"ATP ranking difference",featureTournament:"In-tournament game performance",heroLead:"Built on history.",heroEm:"before the match.",heroTail:"Ready ",heroIntro:"A leakage-free machine learning model combining ATP match history, player strength and everything known before the first serve.",matches:"matches",rankingQuality:"Ranking quality",probabilityQuality:"Probability quality",architecture:"MODEL ARCHITECTURE",perspectives:"Two perspectives, one probability",xgb:"Captures complex relationships and thresholds between features.",logistic:"Adds stable, interpretable and well-calibrated probabilities.",final:"Weighted average of both models. Always totals 100% across both players.",neverFuture:"The model never sees the future",raw:"RAW ATP MATCHES",clean:"CLEAN MATCHES",invalid:"Invalid results removed",untouched:"UNTOUCHED TEST",leakage:"Every feature is calculated only from information available before that match.",leakageDetail:"A result never leaks into that match's Elo, form, H2H or in-tournament performance features.",charts:"PERFORMANCE CHARTS",consistent:"How consistent is the model over time?",yearly:"YEARLY FINAL TEST",accuracyYear:"Accuracy by year",partial:"* 2026 uses the currently available partial-season backtest.",drives:"What drives the prediction?",importanceNote:"Values show XGBoost feature importance and are not win probabilities on their own.",confidenceAnalysis:"CONFIDENCE ANALYSIS",confidenceTitle:"Higher confidence, higher accuracy",minimum:"Minimum confidence",accuracy:"Accuracy",coverage:"Coverage",calibration:"Predicted probabilities closely match observed win rates.",guarantee:"A prediction is not a guarantee.",disclaimer:" UMTennis estimates probability; it cannot know injuries, late withdrawals or conditions that emerge during a match."},
    fr:{featureGeneral:"Écart Elo général",featureSurface:"Écart Elo par surface",featurePoints:"Écart de points ATP",featureRank:"Écart au classement ATP",featureTournament:"Performance dans le tournoi",heroLead:"Construit sur l'historique.",heroEm:"avant le match.",heroTail:"Prêt ",heroIntro:"Un modèle de machine learning sans fuite de données combinant l'historique ATP, la force des joueurs et les informations connues avant le premier service.",matches:"matchs",rankingQuality:"Pouvoir de classement",probabilityQuality:"Qualité des probabilités",architecture:"ARCHITECTURE DU MODÈLE",perspectives:"Deux perspectives, une probabilité",xgb:"Détecte les relations complexes et les seuils entre les variables.",logistic:"Ajoute des probabilités stables, interprétables et bien calibrées.",final:"Moyenne pondérée des deux modèles. Le total est toujours de 100 %.",neverFuture:"Le modèle ne voit jamais le futur",raw:"MATCHS ATP BRUTS",clean:"MATCHS NETTOYÉS",invalid:"Résultats invalides supprimés",untouched:"TEST INTACT",leakage:"Chaque variable utilise uniquement les informations disponibles avant le match.",leakageDetail:"Le résultat d'un match ne fuite jamais dans son Elo, sa forme, son H2H ou ses performances dans le tournoi.",charts:"GRAPHIQUES DE PERFORMANCE",consistent:"Le modèle reste-t-il constant dans le temps ?",yearly:"TEST FINAL ANNUEL",accuracyYear:"Précision par année",partial:"* La valeur 2026 utilise le backtest partiel disponible.",drives:"Qu'est-ce qui influence la prédiction ?",importanceNote:"Ces valeurs indiquent l'importance des variables XGBoost et ne sont pas des probabilités de victoire.",confidenceAnalysis:"ANALYSE DE CONFIANCE",confidenceTitle:"Plus de confiance, plus de précision",minimum:"Confiance minimale",accuracy:"Précision",coverage:"Couverture",calibration:"Les probabilités prédites correspondent étroitement aux taux de victoire observés.",guarantee:"Une prédiction n'est pas une garantie.",disclaimer:" UMTennis estime une probabilité ; il ne peut pas connaître les blessures, forfaits tardifs ou conditions apparues pendant le match."},
    es:{featureGeneral:"Diferencia de Elo general",featureSurface:"Diferencia de Elo por superficie",featurePoints:"Diferencia de puntos ATP",featureRank:"Diferencia de ranking ATP",featureTournament:"Rendimiento en el torneo",heroLead:"Construido con el historial.",heroEm:"antes del partido.",heroTail:"Listo ",heroIntro:"Un modelo de machine learning sin data leakage que combina el historial ATP, la fuerza de los jugadores y lo conocido antes del primer saque.",matches:"partidos",rankingQuality:"Calidad de clasificación",probabilityQuality:"Calidad de probabilidad",architecture:"ARQUITECTURA DEL MODELO",perspectives:"Dos perspectivas, una probabilidad",xgb:"Captura relaciones complejas y umbrales entre variables.",logistic:"Aporta probabilidades estables, interpretables y bien calibradas.",final:"Promedio ponderado de ambos modelos. Siempre suma 100 % entre los jugadores.",neverFuture:"El modelo nunca ve el futuro",raw:"PARTIDOS ATP CRUDOS",clean:"PARTIDOS LIMPIOS",invalid:"Resultados inválidos eliminados",untouched:"TEST SIN TOCAR",leakage:"Cada variable se calcula solo con información disponible antes del partido.",leakageDetail:"El resultado nunca se filtra en el Elo, la forma, el H2H o el rendimiento del mismo partido.",charts:"GRÁFICOS DE RENDIMIENTO",consistent:"¿Qué tan consistente es el modelo con el tiempo?",yearly:"TEST FINAL ANUAL",accuracyYear:"Precisión por año",partial:"* El valor de 2026 usa el backtest parcial disponible.",drives:"¿Qué impulsa la predicción?",importanceNote:"Los valores muestran la importancia de variables en XGBoost y no equivalen a probabilidades de victoria.",confidenceAnalysis:"ANÁLISIS DE CONFIANZA",confidenceTitle:"Más confianza, mayor precisión",minimum:"Confianza mínima",accuracy:"Precisión",coverage:"Cobertura",calibration:"Las probabilidades predichas se acercan a las tasas de victoria observadas.",guarantee:"Una predicción no es una garantía.",disclaimer:" UMTennis estima probabilidades; no puede conocer lesiones, retiros de última hora o condiciones surgidas durante el partido."},
    de:{featureGeneral:"Allgemeine Elo-Differenz",featureSurface:"Belag-Elo-Differenz",featurePoints:"ATP-Punktedifferenz",featureRank:"ATP-Rangdifferenz",featureTournament:"Leistung im Turnier",heroLead:"Auf Historie aufgebaut.",heroEm:"vor dem Match.",heroTail:"Bereit ",heroIntro:"Ein leakage-freies Machine-Learning-Modell aus ATP-Matchhistorie, Spielerstärke und allen vor dem ersten Aufschlag bekannten Informationen.",matches:"Matches",rankingQuality:"Rangqualität",probabilityQuality:"Wahrscheinlichkeitsqualität",architecture:"MODELLARCHITEKTUR",perspectives:"Zwei Perspektiven, eine Wahrscheinlichkeit",xgb:"Erkennt komplexe Zusammenhänge und Schwellenwerte zwischen Features.",logistic:"Ergänzt stabile, interpretierbare und gut kalibrierte Wahrscheinlichkeiten.",final:"Gewichteter Mittelwert beider Modelle. Zusammen immer 100 %.",neverFuture:"Das Modell sieht niemals die Zukunft",raw:"ROHE ATP-MATCHES",clean:"BEREINIGTE MATCHES",invalid:"Ungültige Ergebnisse entfernt",untouched:"UNBERÜHRTER TEST",leakage:"Jedes Feature wird nur aus Informationen vor dem Match berechnet.",leakageDetail:"Ein Ergebnis fließt nie in Elo, Form, H2H oder Turnierleistung desselben Matches ein.",charts:"PERFORMANCE-DIAGRAMME",consistent:"Wie konstant ist das Modell über die Zeit?",yearly:"JÄHRLICHER FINALTEST",accuracyYear:"Genauigkeit nach Jahr",partial:"* Der Wert 2026 verwendet den aktuell verfügbaren Teil-Saison-Backtest.",drives:"Was beeinflusst die Prognose?",importanceNote:"Die Werte zeigen die XGBoost-Feature-Importance und sind keine Siegchancen.",confidenceAnalysis:"KONFIDENZANALYSE",confidenceTitle:"Höhere Konfidenz, höhere Genauigkeit",minimum:"Minimale Konfidenz",accuracy:"Genauigkeit",coverage:"Abdeckung",calibration:"Die vorhergesagten Wahrscheinlichkeiten liegen nahe an den beobachteten Siegraten.",guarantee:"Eine Prognose ist keine Garantie.",disclaimer:" UMTennis schätzt Wahrscheinlichkeiten; Verletzungen, kurzfristige Absagen oder Matchbedingungen sind nicht vorhersehbar."},
    it:{featureGeneral:"Differenza Elo generale",featureSurface:"Differenza Elo per superficie",featurePoints:"Differenza punti ATP",featureRank:"Differenza ranking ATP",featureTournament:"Rendimento nel torneo",heroLead:"Costruito sulla storia.",heroEm:"prima della partita.",heroTail:"Pronto ",heroIntro:"Un modello di machine learning senza data leakage che combina storico ATP, forza dei giocatori e informazioni note prima del primo servizio.",matches:"partite",rankingQuality:"Qualità del ranking",probabilityQuality:"Qualità delle probabilità",architecture:"ARCHITETTURA DEL MODELLO",perspectives:"Due prospettive, una probabilità",xgb:"Coglie relazioni complesse e soglie tra le feature.",logistic:"Aggiunge probabilità stabili, interpretabili e ben calibrate.",final:"Media ponderata dei due modelli. Il totale tra i giocatori è sempre 100%.",neverFuture:"Il modello non vede mai il futuro",raw:"PARTITE ATP GREZZE",clean:"PARTITE PULITE",invalid:"Risultati non validi rimossi",untouched:"TEST INALTERATO",leakage:"Ogni feature è calcolata solo con informazioni disponibili prima della partita.",leakageDetail:"Il risultato non entra mai nell'Elo, nella forma, nell'H2H o nel rendimento della stessa partita.",charts:"GRAFICI DELLE PRESTAZIONI",consistent:"Quanto è costante il modello nel tempo?",yearly:"TEST FINALE ANNUALE",accuracyYear:"Precisione per anno",partial:"* Il valore 2026 usa il backtest parziale attualmente disponibile.",drives:"Cosa influenza il pronostico?",importanceNote:"I valori mostrano la feature importance di XGBoost e non sono probabilità di vittoria.",confidenceAnalysis:"ANALISI DELL'AFFIDABILITÀ",confidenceTitle:"Più affidabilità, maggiore precisione",minimum:"Affidabilità minima",accuracy:"Precisione",coverage:"Copertura",calibration:"Le probabilità previste sono molto vicine ai tassi di vittoria osservati.",guarantee:"Un pronostico non è una garanzia.",disclaimer:" UMTennis stima probabilità; non può conoscere infortuni, ritiri dell'ultimo minuto o condizioni emerse durante la partita."},
  }[language];
  const features=[
    {name:m.featureGeneral,value:100,weight:22.1},
    {name:m.featureSurface,value:60,weight:13.3},
    {name:m.featurePoints,value:22,weight:4.9},
    {name:m.featureRank,value:12,weight:2.6},
    {name:m.featureTournament,value:7,weight:1.5},
  ];
  const [threshold,setThreshold]=useState(1);
  const words=dictionary(language,"local");
  const confidence=[
    {label:"≥ 60%",accuracy:71.9,coverage:67.8},
    {label:"≥ 70%",accuracy:78.0,coverage:39.7},
    {label:"≥ 80%",accuracy:84.5,coverage:18.0},
    {label:"≥ 90%",accuracy:94.4,coverage:4.8},
  ];
  const yearlyPerformance=[
    {year:"2023",accuracy:66.01},{year:"2024",accuracy:66.48},{year:"2025",accuracy:66.09},{year:"2026*",accuracy:65.96},
  ];
  const yearlyY = (rate: number) => 32 + (68 - rate) * 42;
  function yearlyChart(compact: boolean) {
    const width = compact ? 390 : 1025;
    const first = compact ? 83 : 110;
    const last = width - (compact ? 37 : 65);
    const x = (i: number) => first + i * (last - first) / (yearlyPerformance.length - 1);
    const path = yearlyPerformance.map((p, i) => x(i) + "," + yearlyY(p.accuracy)).join(" ");
    return <svg className={compact ? "mobile-yearly-svg" : "desktop-yearly-svg"}
      viewBox={`0 0 ${width} 204`} role="img" aria-label={m.accuracyYear}>
      {[65,66,67,68].map(tick => <g key={tick}>
        <line x1={compact ? 43 : 65} x2={last} y1={yearlyY(tick)} y2={yearlyY(tick)}/>
        <text x={compact ? 0 : 12} y={yearlyY(tick) + 5}>{tick}%</text>
      </g>)}
      <polyline className="chart-area-line" points={path}/>
      {yearlyPerformance.map((point, i) => <g className="chart-point" key={point.year}>
        <ChartDot x={x(i)} y={yearlyY(point.accuracy)} radius={compact ? 5 : 6}/>
        <text className="point-value" x={x(i)} y={yearlyY(point.accuracy) - 17}>{words.pct(point.accuracy,2)}</text>
        <text className="axis-label" x={x(i)} y="190">{point.year}</text>
      </g>)}
    </svg>;
  }
  return <section className="model-page">
    <div className="model-hero">
      <div className="model-eyebrow"><Icon name="model"/> UMTennis · {words.about}</div>
      <h1>{m.heroLead}<br/>{language==="tr"?<><em>{m.heroEm}</em>{m.heroTail}</>:<>{m.heroTail}<em>{m.heroEm}</em></>}</h1>
      <p>{m.heroIntro}</p>
      <div className="hero-metrics">
        <article><small>{words.test} · {m.accuracy}</small><b>{words.num(fullTest.high,2)}<span>%</span></b><p>2023–2025 · {fullTest.total.toLocaleString(language)} {m.matches}</p></article>
        <article><small>ROC–AUC</small><b>{words.num(0.726,3)}</b><p>{m.rankingQuality}</p></article>
        <article><small>LOG LOSS</small><b>{words.num(0.608,3)}</b><p>Brier · {words.num(0.211,3)}</p></article>
        <article><small>2026 BACKTEST</small><b>{words.num(65.96,2)}<span>%</span></b><p>ROC–AUC · {words.num(0.733,3)}</p></article>
      </div>
    </div>

    <div className="model-content">
      <BenchmarkChart language={language} matches={m.matches} test={words.test}/>
      <section className="model-block engine-block">
        <div className="block-heading"><span>02</span><div><small>{m.architecture}</small><h2>{m.perspectives}</h2></div></div>
        <div className="ensemble-visual">
          <article className="model-node"><div className="node-index">60%</div><small>NON-LINEAR</small><h3>XGBoost</h3><p>{m.xgb}</p></article>
          <div className="ensemble-join"><i/><span>+</span><i/></div>
          <article className="model-node"><div className="node-index">40%</div><small>LINEAR</small><h3>Logistic Regression</h3><p>{m.logistic}</p></article>
          <div className="ensemble-arrow">→</div>
          <article className="model-node final-node"><span className="glow-dot output-dot" aria-hidden="true"/><small>FINAL OUTPUT</small><h3>{words.match.prediction}</h3><p>{m.final}</p></article>
        </div>
      </section>

      <section className="model-block process-block">
        <div className="block-heading"><span>03</span><div><small>LEAKAGE-FREE PIPELINE</small><h2>{m.neverFuture}</h2></div></div>
        <div className="process-line">
          <article><b>{(148669).toLocaleString(language)}</b><small>{m.raw}</small><p>1981–2026</p></article><i>→</i>
          <article><b>{(120917).toLocaleString(language)}</b><small>{m.clean}</small><p>{m.invalid}</p></article><i>→</i>
          <article><b>119</b><small>{words.features}</small><p>Elo · Form · H2H · Surface</p></article><i>→</i>
          <article><b>5</b><small>TIME-SERIES CV FOLDS</small><p>1990–2022</p></article><i>→</i>
          <article className="process-highlight"><b>{fullTest.total.toLocaleString(language)}</b><small>{m.untouched}</small><p>2023–2025</p></article>
        </div>
        <div className="leakage-note"><span>✓</span><p><b>{m.leakage}</b><small>{m.leakageDetail}</small></p></div>
      </section>

      <section className="model-block charts-block">
        <div className="block-heading"><span>04</span><div><small>{m.charts}</small><h2>{m.consistent}</h2></div></div>
        <div className="chart-grid" style={{gridTemplateColumns:"1fr"}}>
          <article className="chart-card yearly-chart">
            <div className="chart-title"><div><small>{m.yearly}</small><h3>{m.accuracyYear}</h3></div><span><i/> {m.accuracy}</span></div>
            {yearlyChart(false)}
            {yearlyChart(true)}
            <p>{m.partial}</p>
          </article>

        </div>
      </section>

      <div className="model-two-column">
        <section className="model-block feature-block">
          <div className="block-heading"><span>05</span><div><small>FEATURE IMPORTANCE</small><h2>{m.drives}</h2></div></div>
          <div className="feature-bars">{features.map(feature=><div className="feature-bar" key={feature.name}><div><span>{feature.name}</span><b>{words.pct(feature.weight)}</b></div><i><span style={{width:`${feature.value}%`}}/></i></div>)}</div>
          <p className="feature-footnote">{m.importanceNote}</p>
        </section>

        <section className="model-block confidence-block">
          <div className="block-heading"><span>06</span><div><small>{m.confidenceAnalysis}</small><h2>{m.confidenceTitle}</h2></div></div>
          <div className="confidence-table"><div className="confidence-head"><span>{m.minimum}</span><span>{m.accuracy}</span><span>{m.coverage}</span></div>{confidence.map((row,i)=><button type="button" aria-pressed={i===threshold} onClick={()=>setThreshold(i)} className="confidence-row" key={row.label}><b>{row.label}</b><strong>{words.pct(row.accuracy)}</strong><span>{words.pct(row.coverage)}</span></button>)}</div>
          <div className="threshold-plot" aria-live="polite">{(["accuracy","coverage"] as const).map(k=><div key={k}><span>{m[k]} · {words.pct(confidence[threshold][k])}</span><i style={{width:confidence[threshold][k]+"%"}}/></div>)}</div>
          <div className="calibration-card"><small>EXPECTED CALIBRATION ERROR</small><b>{words.num(0.0052,4)}</b><p>{m.calibration}</p></div>
        </section>
      </div>

      <section className="model-disclaimer"><span>UM</span><p><b>{m.guarantee}</b>{m.disclaimer}</p></section>
      <details className="photo-credits"><summary>{words.credit}</summary><p>
        <a href="https://github.com/umutaylcn/umtennis-api">UMTennis API · MIT</a> / <a href="https://github.com/JeffSackmann/tennis_atp">ATP · Jeff Sackmann · CC BY-NC-SA 4.0</a> / <a href="https://github.com/Aneeshers/tennis-sackmann-archive">Aneeshers · ATP archive</a> / <a href="https://github.com/umutaylcn/UMTennis/blob/main/PLAYER_PHOTO_SOURCES.md">UMTennis · Photo credits</a></p><p>Player portraits are edited cutouts of source photographs. <a href="https://commons.wikimedia.org/wiki/File:Casper_Ruud_(2023_US_Open)_01.jpg" target="_blank" rel="noreferrer">Casper Ruud</a>, <a href="https://commons.wikimedia.org/wiki/File:Mattia_Bellucci_(2024_DC_Open)_02.jpg" target="_blank" rel="noreferrer">Mattia Bellucci</a> and <a href="https://commons.wikimedia.org/wiki/File:Timofey_Skatov_(2026_US_Open)_01.jpg" target="_blank" rel="noreferrer">Timofey Skatov</a>: Hameltion, <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>. <a href="https://commons.wikimedia.org/wiki/File:Bernard_Tomic_2,_Wimbledon_2013_-_Diliff.jpg" target="_blank" rel="noreferrer">Bernard Tomic</a>: David Iliff, <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noreferrer">CC BY-SA 3.0</a>. <a href="https://commons.wikimedia.org/wiki/File:Marcos_Giron_((SA)_at_2014_USOPEN.jpg" target="_blank" rel="noreferrer">Marcos Giron</a>: Emmett Hume, CC BY-SA 4.0. <a href="https://www.tennismagazin.de/news/max-schoenhaus-im-portraet-der-zocker-aus-dem-sauerland/" target="_blank" rel="noreferrer">Max Schoenhaus</a>: Imago / Hasenkopf. Backgrounds were removed and portraits cropped or resized.</p></details>
    </div>
  </section>;
}

export function MatchDashboard(){
  const library=useLibrary();
  const [mode,setMode]=useStored<"dark"|"light"|"system">("umt-mode","system",v=>["dark","light","system"].includes(v));
  const [system,setSystem]=useState<"dark"|"light">("dark");
  const theme=mode==="system"?system:mode;
  function toggleTheme(){setMode(theme==="light"?"dark":"light");}
  const [preference,chooseLanguage]=useStored<Language|null>("umt-lang",null,v=>!!v&&Object.hasOwn(sectionLabels,v));
  const [device,setDevice]=useState<Language>("en");
  const language=preference??device;
  const [view,setView]=useState<View>("matches");
  const [timezone,setTimezone]=useStored("umt-zone","local",v=>{
   if(v==="local")return true;
   try{new Intl.DateTimeFormat("en",{timeZone:v});return true;}catch{return false;}
  });
  const words=useMemo(()=>dictionary(language,timezone),[language,timezone]);
  const [generated,stamp]=useState("");
  const [offline,cache]=useState(false);
  const [resultsDate,dateResults]=useState("");
  const [staleResults,markResults]=useState(false);
  const [replayId,replay]=useState<string|null>(null);
  const [snapshotMatch,hold]=useState<Prediction|null>(null);
  const [visitedRanks,keepRanks]=useState(false);
  useEffect(()=>{
    const media=window.matchMedia("(prefers-color-scheme: light)");
    const update=()=>setSystem(media.matches?"light":"dark");
    const lang=navigator.languages.map(tag=>tag.split("-")[0]).find(v=>Object.hasOwn(sectionLabels,v));
    const frame=requestAnimationFrame(()=>{
    setDevice((lang as Language)??"en");
    update();
    try {
     const old=localStorage.getItem("umt-theme");
     if(old==="light"||old==="dark"){setMode(old);localStorage.removeItem("umt-theme");}
    }catch{ /* Storage disabled. */ }
    });
    media.addEventListener("change",update);
    if(process.env.NODE_ENV==="production"&&"serviceWorker" in navigator){
      void navigator.serviceWorker.register("/offline.js").then(()=>navigator.serviceWorker.ready).then(reg=>{
        reg.active?.postMessage({type:"warm",urls:performance.getEntriesByType("resource").map(r=>r.name)});
      }).catch(()=>{ /* Offline support requires a secure context. */ });
    }
    return ()=>{cancelAnimationFrame(frame);media.removeEventListener("change",update);};
  },[setMode]);
  const [matches,setMatches]=useState<Match[]>([]);
  const isShowroom=view==="showroom";
  const [nowMs,setNowMs]=useState(()=>Date.now());
  const [precomputedPredictions,setPrecomputedPredictions]=useState<Record<string,Prediction>>({});
  const [previousMatches,setPreviousMatches]=useState<PreviousMatch[]>([]);
  const [selection,setSelection]=useState<number|null>(null);
  const [status,setStatus]=useState<"loading"|"ready"|"error">("loading");
  const [loadingElapsed,setLoadingElapsed]=useState(0);
  const [loadAttempt,setLoadAttempt]=useState(0);
  const [previousStatus,setPreviousStatus]=useState<"loading"|"ready"|"error">("loading");
  const [previousAttempt,setPreviousAttempt]=useState(0);
  const previousRequested=useRef(false);
  const [upcomingFilter,setUpcomingFilter]=useState(emptyFilter);
  const [collapsed,collapse]=useState<string[]>([]);
  const [resultFilter,setResultFilter]=useState(emptyFilter);
  const [day,setDay]=useState("");
  const [mobileSettingsOpen,setMobileSettingsOpen]=useState(false);
  const [mobileNavHidden,setMobileNavHidden]=useState(false);
  const timezoneOptions=useMemo(()=>{
    return [
      {value:"local",label:words.local},
      {value:"UTC",label:"UTC"},
      {value:"Europe/London",label:"GMT / BST"},
      {value:"Europe/Paris",label:"CET / CEST"},
      {value:"Europe/Athens",label:"EET / EEST"},
      {value:"Europe/Istanbul",label:"Türkiye"},
      {value:"America/New_York",label:"ET"},
      {value:"America/Chicago",label:"CT"},
      {value:"America/Denver",label:"MT"},
      {value:"America/Los_Angeles",label:"PT"},
      {value:"America/Sao_Paulo",label:"Brazil"},
      {value:"Asia/Dubai",label:"Dubai"},
      {value:"Asia/Kolkata",label:"India"},
      {value:"Asia/Bangkok",label:"Bangkok"},
      {value:"Asia/Singapore",label:"Singapore"},
      {value:"Asia/Hong_Kong",label:"Hong Kong"},
      {value:"Asia/Tokyo",label:"Japan"},
      {value:"Asia/Seoul",label:"South Korea"},
      {value:"Australia/Sydney",label:"Australia"},
    ];
  },[words.local]);
  const t=words.match;
  const demoCopy=words.show;
  const retryLabel={tr:"Tekrar dene",en:"Try again",fr:"Réessayer",es:"Reintentar",de:"Erneut versuchen",it:"Riprova"}[language];
  const estimateLabel={tr:"Tahmini ilerleme",en:"Estimated progress",fr:"Progression estimée",es:"Progreso estimado",de:"Geschätzter Fortschritt",it:"Avanzamento stimato"}[language];
  const loadingPercent=Math.min(95,Math.round(95*(1-Math.exp(-loadingElapsed/48))));
  const availableMatches=useMemo(()=>status==="ready"?visibleUpcomingMatches(matches,previousMatches,nowMs):[],[matches,previousMatches,status,nowMs]);
  const primeMatch=isShowroom&&selection!=null?primeMatchesById.get(selection):undefined;
  const match=view==="matches"&&selection!=null?availableMatches.find(m=>m.match_id===selection):undefined;
  const savedMatch=view==="matches"&&replayId?(library.saved.find(p=>identity(p)===replayId)??(snapshotMatch&&identity(snapshotMatch)===replayId?snapshotMatch:undefined)):undefined;
  const selected=primeMatch??match??savedMatch;
  const prediction=primeMatch??(match?precomputedPredictions[String(match.match_id)]:savedMatch);
  const calendar=schedule(availableMatches,timezone,day);
  const visibleMatches=filterMatches(calendar.items,upcomingFilter,library.keys).sort((a,b)=>b.match_strength-a.match_strength);
  useEffect(()=>{
    const updateClock=()=>setNowMs(Date.now());
    const clockInterval=window.setInterval(updateClock,60_000);
    document.addEventListener("visibilitychange",updateClock);
    return()=>{window.clearInterval(clockInterval);document.removeEventListener("visibilitychange",updateClock);};
  },[]);

  useEffect(()=>{
    let frame=0;
    function updateMobileHeader(){
      frame=0;
      const currentY=Math.max(0,window.scrollY);
      const isMobile=window.matchMedia("(max-width: 760px)").matches;
      if(!isMobile){setMobileNavHidden(false);return;}
      setMobileNavHidden(currentlyHidden=>currentlyHidden?currentY>20:currentY>=80);
      if(currentY>=80)setMobileSettingsOpen(false);
    }
    function closeMenu(event:Event){
      if(event instanceof KeyboardEvent&&event.key!=="Escape")return;
      const target=event.target instanceof Element?event.target:null;
      if(!target?.closest(".appearance-control")||event instanceof KeyboardEvent)
        document.querySelector(".appearance-control details[open]")?.removeAttribute("open");
      if(!target?.closest(".header-controls,.mobile-settings-toggle")||event instanceof KeyboardEvent)
        setMobileSettingsOpen(false);
    }
    document.addEventListener("pointerdown",closeMenu); document.addEventListener("keydown",closeMenu);
    function handleScroll(){if(!frame)frame=window.requestAnimationFrame(updateMobileHeader);}
    window.addEventListener("scroll",handleScroll,{passive:true});
    window.addEventListener("resize",handleScroll);
    return()=>{document.removeEventListener("pointerdown",closeMenu);document.removeEventListener("keydown",closeMenu);window.removeEventListener("scroll",handleScroll);window.removeEventListener("resize",handleScroll);if(frame)window.cancelAnimationFrame(frame);};
  },[]);

  useEffect(()=>{
    function restorePage(){
      const params=new URLSearchParams(window.location.search);
      const next:View=params.has("rankings")?"rankings":params.has("results")?"previous":
        params.has("model")?"model":params.has("showroom")||params.has("time-machine")||params.get("mock")==="rounds"?"showroom":"matches";
      setView(next);
      if(next==="rankings")keepRanks(true);
      replay(params.get("saved"));
      setSelection(params.has("match")?Number(params.get("match")):null);
      setMobileSettingsOpen(false);
    }
    const timer=window.setTimeout(restorePage,0);
    window.addEventListener("popstate",restorePage);
    return()=>{window.clearTimeout(timer);window.removeEventListener("popstate",restorePage);};
  },[]);

  useEffect(()=>{
    const controller=new AbortController();
    const startedAt=Date.now();
    const timer=window.setInterval(()=>setLoadingElapsed(Math.floor((Date.now()-startedAt)/1000)),1000);
    const url="/data/upcoming.json";
    let pending=false;
    const refresh=async(initial:boolean)=>{
      if(pending)return;
      pending=true;
      try{
        const {data,stale}=await snapshot(url,()=>fetch("/data/upcoming.json",{signal:AbortSignal.any([controller.signal,AbortSignal.timeout(15000)]),cache:"no-store"}),upcoming,controller.signal);
        if(controller.signal.aborted)return;
        setPrecomputedPredictions(data.predictions);
        setNowMs(Date.now());
        setMatches(data.matches);
        stamp(data.generated_at_utc);
        cache(stale);
        setStatus("ready");
      }catch{
        if(controller.signal.aborted)return;
        if(initial)setStatus(old=>old==="ready"?old:"error");
        cache(true);
      }finally{pending=false;window.clearInterval(timer);}
    };
    void refresh(true);
    const refreshInterval=window.setInterval(()=>{if(document.visibilityState==="visible")void refresh(false);},60_000);
    const onVisible=()=>{if(document.visibilityState==="visible")void refresh(false);};
    document.addEventListener("visibilitychange",onVisible);window.addEventListener("online",onVisible);
    return()=>{controller.abort();window.clearInterval(timer);window.clearInterval(refreshInterval);document.removeEventListener("visibilitychange",onVisible);window.removeEventListener("online",onVisible);};
  },[loadAttempt]);
  useEffect(()=>{
    const controller=new AbortController();
    const load=async()=>{
      if(previousRequested.current)return;
      previousRequested.current=true;
      try{
        const {data,stale}=await snapshot("/data/previous.json",()=>fetch("/data/previous.json",{cache:"no-store",signal:AbortSignal.any([controller.signal,AbortSignal.timeout(15000)])}),previous,controller.signal);
        if(controller.signal.aborted)return;
        setPreviousMatches(data.matches.filter(m=>!/\blaver\s+cup\b/i.test(m.tournament_name)));
        setPreviousStatus("ready");
        dateResults(data.generated_at_utc);
        markResults(stale);
      }catch{
        if(!controller.signal.aborted){setPreviousStatus(old=>old==="ready"?old:"error");markResults(true);}
      }finally{if(!controller.signal.aborted)previousRequested.current=false;}
    };
    void load();
    window.addEventListener("online",load);
    return ()=>{previousRequested.current=false;controller.abort();window.removeEventListener("online",load)};
  // The exporter stamps both match feeds together. Re-read results when
  // polling detects a publication, not on every one-minute clock tick.
  },[previousAttempt,generated]);
  function retryUpcoming(){setStatus("loading");setLoadingElapsed(0);setLoadAttempt(current=>current+1);}
  function retryPrevious(){previousRequested.current=false;setPreviousStatus(old=>old==="ready"?old:"loading");setPreviousAttempt(current=>current+1);}
  function formatStart(value:string){const locale:Record<Language,string>={en:"en-GB",tr:"tr-TR",fr:"fr-FR",es:"es-ES",de:"de-DE",it:"it-IT"};return new Intl.DateTimeFormat(locale[language],{timeZone:timezone==="local"?undefined:timezone,weekday:"short",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}).format(new Date(value));}
  function formatFixtureStart(match:Match){
    const locale:Record<Language,string>={en:"en-GB",tr:"tr-TR",fr:"fr-FR",es:"es-ES",de:"de-DE",it:"it-IT"};
    const labels:Record<Language,{tba:string,timeTba:string,notBefore:string}>={
      en:{tba:"Schedule TBA",timeTba:"time TBA",notBefore:"Not before"},
      tr:{tba:"Program bekleniyor",timeTba:"saat bekleniyor",notBefore:"En erken"},
      fr:{tba:"Horaire à confirmer",timeTba:"heure à confirmer",notBefore:"Pas avant"},
      es:{tba:"Horario por confirmar",timeTba:"hora por confirmar",notBefore:"No antes de"},
      de:{tba:"Spielplan offen",timeTba:"Uhrzeit offen",notBefore:"Nicht vor"},
      it:{tba:"Orario da confermare",timeTba:"ora da confermare",notBefore:"Non prima delle"},
    };
    if(match.schedule_precision==="tba")return labels[language].tba;
    if(match.schedule_precision==="date_only"){
      const date=new Intl.DateTimeFormat(locale[language],{timeZone:"UTC",weekday:"short",day:"numeric",month:"short"}).format(new Date(match.start_time_utc));
      return `${date} · ${labels[language].timeTba}`;
    }
    if(match.schedule_precision==="not_before")return `${labels[language].notBefore} ${formatStart(match.start_time_utc)}`;
    return formatStart(match.start_time_utc);
  }
  const positions=useRef<Partial<Record<View,number>>>({});
  const sections=["matches","previous","showroom","rankings","model"] as const;
  function visit(next:View,match?:Match,saved?:string){
    const url=new URL(window.location.href);
    const params=url.searchParams;
    for(const key of ["rankings","results","showroom","model","match","time-machine","mock","saved"])params.delete(key);
    if(next!=="matches")params.set(next==="previous"?"results":next,"");
    if(next==="rankings")keepRanks(true);
    if(saved)params.set("saved",saved);
    replay(saved??null);
    if(match)params.set("match",String(match.match_id));
    if(url.href!==window.location.href)window.history.pushState(null,"",url);
    setMobileSettingsOpen(false);
    setView(next);
    setSelection(match?.match_id??null);
    if(!selected)positions.current[view]=window.scrollY;
    const same=next===view&&!selected;
    const top=match||saved||same?0:positions.current[next]??0;
    requestAnimationFrame(()=>window.scrollTo({top,behavior:same&&!match&&!saved&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches?"smooth":"instant"}));
  }
  function navigate(next:View){visit(next);}
  const swipe=useSwipe(step=>{
    if(selected||library.panels.length)return;
    const next=sections[sections.indexOf(view)+step];
    if(next)navigate(next);
  });
  function openMatch(match:Match){visit(isShowroom?"showroom":"matches",match);}
  function closeMatch(){navigate(isShowroom?"showroom":"matches");}
  const surfaceClass=view==="model"?"model":view==="previous"?"history":selected?.surface.toLowerCase()??"default";

  const offSeason=status==="ready"&&!availableMatches.length;
  const copy=studioCopy[language];
  function openScenario(match:PrimeMatch){visit("showroom",match);}

  function replayMatch(m:Prediction){
    library.clear();
    hold(m);
    if(primeMatchesById.has(m.match_id))visit("showroom",m);
    else visit("matches",undefined,identity(m));
  }
  return <DeskContext.Provider value={{...library,t:words,portrait:rankingPortrait,previous:previousMatches,revision:generated,replay:replayMatch}}><main {...swipe} lang={language} data-theme={theme} data-view={view} className={`site-screen surface-${surfaceClass}`}>
    <header className={`umt-header${mobileNavHidden?" mobile-nav-hidden":""}`}>
      <button className="umt-logo" lang="en" onClick={()=>navigate("matches")} aria-label="UMTENNIS"><Wordmark/></button>
      <nav>{sections.map(item=><button key={item} className={view===item?"active":""} aria-current={view===item?"page":undefined} type="button" onClick={()=>navigate(item)}><Icon name={item}/>{item==="model"?words.modelTab:item==="previous"?copy[5]:item==="matches"?t.matches:sectionLabels[language][item]}</button>)}</nav>
      <button className="utility" title={words.elo.search+" (Ctrl K)"} aria-label={words.elo.search} onClick={()=>library.open({kind:"search"})}><Icon name="search"/></button>
      <button className="utility" title={words.saved} aria-label={words.saved} onClick={()=>library.open({kind:"library"})}><Icon name="bookmark"/>{!!(library.saved.length+library.favorites.length)&&<i/>}</button>
      <div className="appearance-control"><button className="theme-toggle" onClick={toggleTheme} title={copy[3]} aria-label={copy[3]} aria-pressed={theme==="light"}><Icon name={theme==="dark"?"sun":"moon"}/></button>
      <details><summary aria-label={words.appearance} title={words.appearance}><Icon name="right"/></summary>
        <div className="custom-options">{(["system","dark","light"] as const).map(v=><button key={v} aria-pressed={v===mode} onClick={e=>{setMode(v);e.currentTarget.closest("details")!.open=false}}>{words[v]}{mode===v&&" ✓"}</button>)}</div>
      </details></div>
      <button className={`mobile-settings-toggle${mobileSettingsOpen?" active":""}`} type="button" aria-label={words.settings} aria-expanded={mobileSettingsOpen} onClick={()=>setMobileSettingsOpen(current=>!current)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M7 14v6"/><circle cx="14" cy="7" r="2"/><circle cx="7" cy="17" r="2"/></svg>
      </button>
      <div className={`header-controls${mobileSettingsOpen?" mobile-open":""}`}>
        <CustomSelect label={words.language} value={language} className="language-field" options={[{value:"en",label:"EN"},{value:"tr",label:"TR"},{value:"fr",label:"FR"},{value:"es",label:"ES"},{value:"de",label:"DE"},{value:"it",label:"IT"}]} onChange={value=>chooseLanguage(value as Language)}/>
        <span className="control-divider" aria-hidden="true"/>
        <CustomSelect label={words.timeZoneLabel} value={timezone} className="timezone-field" options={timezoneOptions} onChange={setTimezone}/>
      </div>
    </header>

    {((offline&&status==="ready")||(staleResults&&previousStatus==="ready"))&&<div role="status" className="cache-line">{words.cache} {(staleResults?resultsDate:generated)&&words.date(staleResults?resultsDate:generated,{year:"numeric",hour:"2-digit",minute:"2-digit"})}</div>}
    {visitedRanks&&<EloArchive language={language} portrait={rankingPortrait}/>}
    {view==="rankings"?null:view==="model"?<ModelDetails language={language}/>:view==="previous"?<PreviousMatches closed={collapsed} setClosed={collapse} matches={previousMatches} status={previousStatus} value={resultFilter} change={setResultFilter} onRetry={retryPrevious}/>:!selected?<section className={`fixture-column${!isShowroom&&status==="loading"?" is-loading":""}`}>
      {(isShowroom||status!=="loading")&&<div className="fixture-heading">
        {isShowroom?<><div className="eyebrow"><Icon name="showroom"/>{demoCopy.badge}</div><h1>{sectionLabels[language].showroom}</h1><p>{primeDescription[language]}</p></>
        :<div className="center-line">
          <h1>{words.center}</h1>
          {offSeason&&<p className="schedule-note"><Icon name="info"/>{t.noUpcoming}</p>}
          {generated&&<button onClick={()=>{setLoadAttempt(n=>n+1);retryPrevious()}} title={words.refresh} aria-label={words.refresh}><Icon name="refresh"/>{words.updated} · {words.date(generated,{hour:"2-digit",minute:"2-digit"})}</button>}
        </div>}
      </div>}
      {!isShowroom&&offSeason&&<>
        <div className="tour-grid">
          <TournamentPreview nowMs={nowMs} timezone={timezone} language={language}/>
          <div className="rail">
            {previousStatus==="ready"?<Track rows={previousMatches} onOpen={()=>navigate("previous")}/>:<button onClick={retryPrevious}>{previousStatus==="loading"?t.loading:retryLabel}</button>}
            <Leaders language={language} onOpen={()=>navigate("rankings")}/>
          </div>
        </div>
        <div className="dream-section">
          <div><h2>{words.collection}</h2><span>{demoCopy.badge}</span><button onClick={()=>navigate("showroom")}>{sectionLabels[language].showroom}<Icon name="right"/></button></div>
          <div className="dream-grid">{[0,6,7].map(i=><Poster key={i} match={SHOWROOM_MATCHES[i]} language={language} caption={demoCopy.badge} portraits={duelPortraits} onOpen={openScenario}/>)}</div>
        </div>
      </>}
      {!isShowroom&&status==="loading"&&<div className="match-loading-inline" role="status" aria-live="polite"><LoadingTennisBall/><span className="match-loading-caption"><span>{t.loading}</span><strong title={estimateLabel}>{loadingPercent}%</strong></span></div>}
      {!isShowroom&&status==="error"&&<div className="match-loading-inline match-load-error"><span>{t.failed}</span><button type="button" onClick={retryUpcoming}>{retryLabel}</button></div>}
      {!isShowroom&&availableMatches.length>0&&<>
        <DayRail days={calendar.days} active={calendar.active} pick={setDay}/>
        <Filters items={calendar.items} value={upcomingFilter} change={setUpcomingFilter}/>
        {!visibleMatches.length&&<div className="message-card">{words.history.none}</div>}
      </>}
      <div className="fixture-list" data-expiry-policy={isShowroom?undefined:"start-plus-3h"}>{(isShowroom?SHOWROOM_MATCHES:visibleMatches).map(match=>{
        const era=isShowroom?primeMatchesById.get(match.match_id):undefined;
        if(era)return <Poster key={match.match_id} match={era} language={language} caption={demoCopy.badge} portraits={duelPortraits} onOpen={openMatch}/>;
        const round=roundPresentation(match.round);
        return <button data-surface={match.surface.toLowerCase()} data-fav={library.liked(match.p1_name)||library.liked(match.p2_name)} className={`fixture-row round-${round.tier}`} type="button" key={match.match_id} onClick={()=>openMatch(match)}>
          <div className="fixture-topline"><span>{match.tournament_name}</span><span>{formatFixtureStart(match)}</span></div>
          <div className="fixture-mainline">
            {(["p1","p2"] as const).map((key,i)=>{
              const side=i?"right":"left";
              const name=match[`${key}_name`],rank=match[`${key}_rank`],chance=match[`${key}_win_probability`];
              return <div key={key} className={"fixture-player "+side}>
                <span className={"fixture-art analysis-player "+side}><span className="analysis-photo-zone"><PlayerPortrait name={name} id={match[`${key}_id`]} side={side}/></span></span>
                <strong className="fixture-probability" style={probabilityTone(chance)}>{words.pct(chance*100)}</strong>
                <b><small>{rank?"#"+rank:"—"}</small>{name} <Favorite mark name={name}/></b>
              </div>;
            })}
            <div className="versus"><b>VS</b><MatchStrength value={match.match_strength} language={language}/></div>
          </div>
          <div className="fixture-footer"><span className={`surface-tag ${match.surface.toLowerCase()}`}>{surfaceLabel(match.surface,language)}</span><span className="fixture-round">{round.tier!=="standard"&&<Icon name="rankings"/>}{showroomRoundLabel(round.label,language)}</span></div>
        </button>;
      })}</div>
    </section>:<section className="match-detail">
      <div className="analysis-tools"><button className="back-button" onClick={closeMatch}><Icon name="left"/> {isShowroom?sectionLabels[language].showroom:t.back}</button>
      {prediction&&<Bookmark match={prediction}/>}</div>
      <div className="match-kicker"><span className={`surface-tag ${selected.surface.toLowerCase()}`}>{surfaceLabel(selected.surface,language)}</span><b>{selected.tournament_name}</b><span>{primeMatch?showroomRoundLabel(roundPresentation(selected.round).label,language):roundPresentation(selected.round).label} · {primeMatch?demoCopy.badge:formatFixtureStart(selected)}</span></div>
      {prediction&&<div className="forecast-note"><MatchStrength language={language} value={selected.match_strength}/><span>{words.history.confidence} · {words.pct(prediction.confidence*100)}</span></div>}
      {!prediction?<div className="message-card">{t.failed}</div>:<>
        <div className="analysis-stage">
          <article className="analysis-player left">
            <button className="portrait-link" aria-label={words.player+" · "+selected.p1_name} onClick={()=>library.player(selected.p1_name)}/>
            <h1 className="analysis-player-name" lang="en"><button onClick={()=>library.player(selected.p1_name)}>{selected.p1_name}</button> <Favorite name={selected.p1_name}/>{primeMatch&&<small className="analysis-player-season">{primeMatch.p1_season}</small>}</h1>
            <div className="analysis-photo-zone">{primeMatch?<ShowroomPortrait name={selected.p1_name} season={primeMatch.p1_season} side="left" matchPortrait={<PlayerPortrait id={selected.p1_id} name={selected.p1_name} side="left"/>}/>:<PlayerPortrait id={selected.p1_id} name={selected.p1_name} side="left"/>}<div className="player-rank-overlay"><p><span>{t.atp}</span><b>{prediction.p1_profile.atp_rank?`#${prediction.p1_profile.atp_rank}`:"—"}</b></p><p><span>{t.elo}</span><b>#{prediction.p1_profile.elo_rank??"—"} · {prediction.p1_profile.elo} Elo</b></p><p><span>{surfaceLabel(selected.surface,language)} {t.surfaceElo}</span><b>#{prediction.p1_profile.surface_elo_rank??"—"} · {prediction.p1_profile.surface_elo} Elo</b></p></div></div>
            <div className={`big-probability player-probability ${prediction.p1_win_probability>=.5?"favorite":"underdog"}`}><span>{t.prediction}</span><b>{words.pct(prediction.p1_win_probability*100)}</b></div>
          </article>
          <section className="comparison-spine">
            <div className="center-pick" data-favorite={prediction.p1_win_probability>=.5?"left":"right"}><Icon name="chart"/><small>{isShowroom?demoCopy.pick:t.modelPick}</small><b>{prediction.predicted_winner}</b></div>
            <div className="win-split" aria-label={t.prediction}><i style={{width:prediction.p1_win_probability*100+"%"}}/><i style={{width:prediction.p2_win_probability*100+"%"}}/></div>
            <div className="comparison-heading"><span><button onClick={()=>library.player(selected.p1_name)}>{selected.p1_name.split(" ").slice(-1)[0]}</button></span><h2>{t.preMatch}</h2><span><button onClick={()=>library.player(selected.p2_name)}>{selected.p2_name.split(" ").slice(-1)[0]}</button></span></div>
            <div className="form-comparisons">
              <FormComparisonRow label={t.last5} left={prediction.p1_profile.last_5} right={prediction.p2_profile.last_5}/>
              <FormComparisonRow label={t.last10} left={prediction.p1_profile.last_10} right={prediction.p2_profile.last_10}/>
              <FormComparisonRow label={`${surfaceLabel(selected.surface,language)} · ${t.surface10}`} left={prediction.p1_profile.surface_last_10} right={prediction.p2_profile.surface_last_10}/>
            </div>
            <div className="metric-comparisons h2h-comparisons">
              <ComparisonRow label={primeMatch?`${t.h2h} · ≤${primeMatch.h2h_through_season}`:t.h2h} left={prediction.h2h.p1_wins} right={prediction.h2h.p2_wins}/>
              <ComparisonRow label={`${surfaceLabel(selected.surface,language)} ${t.surfaceH2h}`} left={prediction.h2h.p1_surface_wins} right={prediction.h2h.p2_surface_wins}/>
            </div>
            <details className="point-detail">
              <summary>{words.points} <Icon name="right"/></summary>
              <ComparisonRow label={t.elo} left={prediction.p1_profile.elo} right={prediction.p2_profile.elo}/>
              <ComparisonRow label={words.label(selected.surface)+" Elo"} left={prediction.p1_profile.surface_elo} right={prediction.p2_profile.surface_elo}/>
            </details>
            <div className="career-metrics-title">{t.career}</div>
            <div className="metric-comparisons">
              {CAREER_METRICS.map(({label,field,suffix,lowerIsBetter})=><ComparisonRow
                key={field} label={t[label]} left={prediction.p1_profile.career[field]} right={prediction.p2_profile.career[field]}
                suffix={suffix} lowerIsBetter={lowerIsBetter} decimals={2}
              />)}
            </div>
          </section>
          <article className="analysis-player right">
            <button className="portrait-link" aria-label={words.player+" · "+selected.p2_name} onClick={()=>library.player(selected.p2_name)}/>
            <h1 className="analysis-player-name" lang="en"><button onClick={()=>library.player(selected.p2_name)}>{selected.p2_name}</button> <Favorite name={selected.p2_name}/>{primeMatch&&<small className="analysis-player-season">{primeMatch.p2_season}</small>}</h1>
            <div className="analysis-photo-zone">{primeMatch?<ShowroomPortrait name={selected.p2_name} season={primeMatch.p2_season} side="right" matchPortrait={<PlayerPortrait id={selected.p2_id} name={selected.p2_name} side="right"/>}/>:<PlayerPortrait id={selected.p2_id} name={selected.p2_name} side="right"/>}<div className="player-rank-overlay"><p><span>{t.atp}</span><b>{prediction.p2_profile.atp_rank?`#${prediction.p2_profile.atp_rank}`:"—"}</b></p><p><span>{t.elo}</span><b>#{prediction.p2_profile.elo_rank??"—"} · {prediction.p2_profile.elo} Elo</b></p><p><span>{surfaceLabel(selected.surface,language)} {t.surfaceElo}</span><b>#{prediction.p2_profile.surface_elo_rank??"—"} · {prediction.p2_profile.surface_elo} Elo</b></p></div></div>
            <div className={`big-probability player-probability ${prediction.p2_win_probability>=.5?"favorite":"underdog"}`}><span>{t.prediction}</span><b>{words.pct(prediction.p2_win_probability*100)}</b></div>
          </article>
        </div>
      <div className="analysis-foot"><span>{demoCopy.data} · {words.date(prediction.state_as_of_utc,{year:"numeric"},true)}</span><span>{primeMatch?demoCopy.intro:prediction.confidence_label}</span></div>
      </>}
    </section>}
    {library.panels.map((panel,i)=><Overlay panel={panel} depth={i} key={i}/>)}
  </main></DeskContext.Provider>;
}
