// Historical 2023–2025 test, independent of the rolling Results archive.
// Use paired counts, not rounded accuracy percentages, to calculate the lift.
export const comparisonCopy = {
  en: ["Accuracy comparison", "ATP ranking", "Overall Elo", "pp", "The ATP comparison excludes 20 matches with missing rankings.", "extra correct picks"],
  tr: ["Doğruluk yüzdelerinin karşılaştırması", "ATP sıralaması", "Genel Elo", "puan", "Sıralama bilgisi eksik 20 maç ATP karşılaştırmasına dahil edilmedi.", "ek doğru tahmin"],
  fr: ["Comparaison des taux de réussite", "Classement ATP", "Elo global", "pts", "La comparaison ATP exclut 20 matchs sans classement complet.", "pronostics corrects de plus"],
  es: ["Comparación de porcentajes de aciertos", "Clasificación ATP", "Elo general", "pp", "La comparación ATP excluye 20 partidos sin datos completos de ranking.", "aciertos más"],
  de: ["Trefferquote im Vergleich", "ATP-Rangliste", "Gesamt-Elo", "Prozentpunkte", "20 Matches ohne vollständige Ranglistendaten wurden vom ATP-Vergleich ausgeschlossen.", "zusätzliche richtige Tipps"],
  it: ["Accuratezza a confronto", "Classifica ATP", "Elo generale", "pp", "Il confronto ATP esclude 20 partite senza dati di classifica completi.", "pronostici corretti in più"],
} as const;

export const benchmarks = [
  { label: 1, total: 7872, baseline: 5034, model: 5208 },
  { label: 2, total: 7892, baseline: 5076, model: 5224 },
] as const;

export const roundingNote = {
  en: "Differences use unrounded accuracy rates.",
  tr: "Puan farkları, yüzdeler yuvarlanmadan önce hesaplandı.",
  fr: "Les écarts sont calculés avant arrondi.",
  es: "Las diferencias se calculan antes de redondear.",
  de: "Die Differenzen beruhen auf ungerundeten Werten.",
  it: "Le differenze sono calcolate prima dell’arrotondamento.",
} as const;

export const ticks = [62, 64, 66, 68] as const;
export function position(rate: number) {
  const first = ticks[0];
  return 100 * (rate - first) / (ticks[ticks.length - 1] - first);
}

export const comparisons = benchmarks.map(({ label, total, baseline, model }) => {
  const low = 100 * baseline / total;
  const high = 100 * model / total;
  const extra = model - baseline;
  return {
    label, total, low, high, extra,
    lift: 100 * extra / total,
    start: position(low),
    span: position(high) - position(low),
  };
});
export const fullTest = comparisons[1];
