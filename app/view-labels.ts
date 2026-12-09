export type Language = "en" | "tr" | "fr" | "es" | "de" | "it";

export const sectionLabels = {
  en:{showroom:"Showroom", rankings:"Rankings", strength:"Match strength", Hard:"Hard", Clay:"Clay", Grass:"Grass", QF:"QF", SF:"SF", F:"F"},
  tr:{showroom:"Düellolar", rankings:"Sıralama", strength:"Maç kalitesi", Hard:"Sert", Clay:"Toprak", Grass:"Çim", QF:"ÇF", SF:"YF", F:"F"},
  fr:{showroom:"Duels", rankings:"Classement", strength:"Niveau du match", Hard:"Dur", Clay:"Terre battue", Grass:"Gazon", QF:"QF", SF:"DF", F:"F"},
  es:{showroom:"Duelos", rankings:"Clasificación", strength:"Nivel del partido", Hard:"Dura", Clay:"Tierra batida", Grass:"Hierba", QF:"CF", SF:"SF", F:"F"},
  de:{showroom:"Duelle", rankings:"Rangliste", strength:"Matchstärke", Hard:"Hartplatz", Clay:"Sand", Grass:"Rasen", QF:"VF", SF:"HF", F:"F"},
  it:{showroom:"Sfide", rankings:"Classifica", strength:"Livello dell’incontro", Hard:"Cemento", Clay:"Terra battuta", Grass:"Erba", QF:"QF", SF:"SF", F:"F"},
} satisfies Record<Language, Record<string, string>>;

export function surfaceLabel(surface: string, language: Language){
  return surface==="Hard"||surface==="Clay"||surface==="Grass"?sectionLabels[language][surface]:surface;
}

export function showroomRoundLabel(round: string, language: Language){
  return round==="F"||round==="SF"||round==="QF"?sectionLabels[language][round]:round;
}
