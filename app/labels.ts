import copy from "./labels.json";
import type { Language as Lang } from "./view-labels";
import type { Match } from "./MatchDashboard";
import { dateText } from "./filters";
const text = {
  searchHint: [
    "Player or tournament",
    "Oyuncu veya turnuva",
    "Joueur ou tournoi",
    "Jugador o torneo",
    "Spieler oder Turnier",
    "Giocatore o torneo",
  ],
  center: [
    "Match center",
    "Maç merkezi",
    "Centre des matchs",
    "Centro de partidos",
    "Matchcenter",
    "Centro partite",
  ],
  refresh: [
    "Refresh",
    "Yenile",
    "Actualiser",
    "Actualizar",
    "Aktualisieren",
    "Aggiorna",
  ],
  cumulative: [
    "Cumulative accuracy",
    "Kümülatif doğruluk yüzdesi",
    "Taux de réussite cumulé",
    "Porcentaje de aciertos acumulado",
    "Kumulative Trefferquote",
    "Accuratezza cumulativa",
  ],
  resultStats: [
    "Match stats",
    "Maç istatistikleri",
    "Statistiques du match",
    "Estadísticas del partido",
    "Matchstatistik",
    "Statistiche della partita",
  ],
  overview: ["Overview", "Özet", "Aperçu", "Resumen", "Übersicht", "Sintesi"],
  playerStats: [
    "Stats",
    "İstatistikler",
    "Statistiques",
    "Estadísticas",
    "Statistik",
    "Statistiche",
  ],
  events: [
    "Tournaments",
    "Turnuvalar",
    "Tournois",
    "Torneos",
    "Turniere",
    "Tornei",
  ],
  champion: [
    "Champion",
    "Şampiyon",
    "Vainqueur",
    "Campeón",
    "Sieger",
    "Campione",
  ],
  finalist: [
    "Runner-up",
    "İkinci",
    "Finaliste",
    "Subcampeón",
    "Finalist",
    "Finalista",
  ],
  exit: [
    "Eliminated",
    "Elendi",
    "Éliminé",
    "Eliminado",
    "Ausgeschieden",
    "Eliminato",
  ],
  group: [
    "Group stage",
    "Grup aşaması",
    "Phase de poules",
    "Fase de grupos",
    "Gruppenphase",
    "Fase a gironi",
  ],
  latest: [
    "Last recorded round",
    "Son kayıtlı tur",
    "Dernier tour connu",
    "Última ronda registrada",
    "Letzte erfasste Runde",
    "Ultimo turno noto",
  ],
  semi: [
    "Semifinal",
    "Yarı final",
    "Demi-finale",
    "Semifinal",
    "Halbfinale",
    "Semifinale",
  ],
  quarter: [
    "Quarterfinal",
    "Çeyrek final",
    "Quart de finale",
    "Cuartos de final",
    "Viertelfinale",
    "Quarti di finale",
  ],
  last16: [
    "Round of 16",
    "Son 16",
    "Huitièmes",
    "Octavos",
    "Achtelfinale",
    "Ottavi",
  ],
  recorded: [
    "Recorded matches",
    "Kayıtlı maçlar",
    "Matchs enregistrés",
    "Partidos registrados",
    "Erfasste Spiele",
    "Partite registrate",
  ],
  allSeasons: [
    "All seasons",
    "Tüm sezonlar",
    "Toutes les saisons",
    "Todas las temporadas",
    "Alle Saisons",
    "Tutte le stagioni",
  ],
  carpet: ["Carpet", "Halı", "Moquette", "Moqueta", "Teppich", "Sintetico"],
  recordScope: [
    "Only recorded singles matches are included. Older records show the month the tournament began.",
    "Yalnızca kayıtlı tekler maçları dahildir. Eski kayıtlarda turnuvanın başladığı ay gösterilir.",
    "Seuls les matchs de simple répertoriés sont inclus. Les anciens résultats indiquent le mois de début du tournoi.",
    "Solo se incluyen partidos individuales registrados. Los resultados antiguos indican el mes en que comenzó el torneo.",
    "Nur erfasste Einzelmatches sind enthalten. Bei älteren Ergebnissen wird der Monat des Turnierbeginns angezeigt.",
    "Sono incluse solo le partite di singolare registrate. Per i risultati meno recenti è indicato il mese di inizio del torneo.",
  ],
  winRate: [
    "Win rate",
    "Galibiyet oranı",
    "Taux de victoires",
    "Porcentaje de victorias",
    "Siegquote",
    "Percentuale di vittorie",
  ],
  perMatch: [
    "Averages per match",
    "Maç başına ortalamalar",
    "Moyennes par match",
    "Promedios por partido",
    "Durchschnitt pro Match",
    "Medie per partita",
  ],
  sampleNote: [
    "Each average uses completed matches with that statistic. The number of matches is in parentheses.",
    "Her ortalama yalnızca o verinin bulunduğu tamamlanmış maçları kapsar. Parantez içinde maç sayısı gösterilir.",
    "Chaque moyenne repose sur les matchs terminés pour lesquels la statistique est disponible. Leur nombre figure entre parenthèses.",
    "Cada promedio se calcula con los partidos terminados que incluyen ese dato. El número de partidos aparece entre paréntesis.",
    "Jeder Durchschnitt basiert auf abgeschlossenen Matches mit dem jeweiligen Wert. Die Anzahl der Matches steht in Klammern.",
    "Ogni media considera solo le partite concluse per le quali il dato è disponibile. Il numero di partite è tra parentesi.",
  ],
  seasonBest: [
    "Highest season-end Elo",
    "En yüksek sezon sonu Elo puanı",
    "Meilleur Elo de fin de saison",
    "Mejor Elo al cierre de temporada",
    "Höchster Saisonendwert",
    "Miglior Elo a fine stagione",
  ],
  seasonNote: [
    "Post-match peaks are unavailable for these surfaces. We show the highest season-end rating or the latest rating if the season is ongoing.",
    "Bu zeminlerde maç sonrası zirve puanı yok. Sezon sonu puanları ve devam eden sezonun son puanı arasından en yükseği gösterilir.",
    "Le record après match est indisponible sur ces surfaces. Le meilleur Elo de fin de saison est affiché, en tenant compte du dernier score de la saison en cours.",
    "No hay máximos tras cada partido para estas superficies. Se muestra el mayor Elo de fin de temporada, incluido el último valor de la temporada en curso.",
    "Für diese Beläge fehlen die Höchstwerte nach einzelnen Matches. Angezeigt wird der höchste Saisonendwert unter Einbeziehung des aktuellen Saisonstands.",
    "Per queste superfici non sono disponibili i massimi dopo ogni partita. Viene mostrato il valore più alto tra quelli di fine stagione e l’ultimo della stagione in corso.",
  ],
  acesTotal: ["Aces", "Ace", "Aces", "Aces", "Asse", "Ace"],
  faultsTotal: [
    "Double faults",
    "Çift hata",
    "Doubles fautes",
    "Dobles faltas",
    "Doppelfehler",
    "Doppi falli",
  ],

  allTime: [
    "All-time",
    "Tüm zamanlar",
    "Records",
    "Histórico",
    "Bestwerte",
    "Record",
  ],
  modelTab: ["Model", "Model", "Modèle", "Modelo", "Modell", "Modello"],
  forecast: ["Model", "Model", "Modèle", "Modelo", "Modell", "Modello"],
  sets: ["Sets", "Set", "Sets", "Sets", "Sätze", "Set"],
  retired: [
    "Retirement",
    "Maçtan çekilme",
    "Abandon",
    "Retirada",
    "Aufgabe",
    "Ritiro",
  ],
  disqualified: [
    "Disqualification",
    "Diskalifiye",
    "Disqualification",
    "Descalificación",
    "Disqualifikation",
    "Squalifica",
  ],
  appearance: [
    "Appearance",
    "Görünüm",
    "Apparence",
    "Apariencia",
    "Darstellung",
    "Aspetto",
  ],
  system: ["System", "Sistem", "Système", "Sistema", "System", "Sistema"],
  light: ["Light", "Açık", "Clair", "Claro", "Hell", "Chiaro"],
  dark: ["Dark", "Koyu", "Sombre", "Oscuro", "Dunkel", "Scuro"],
  advantage: [
    "Better value",
    "Daha iyi değer",
    "Meilleure valeur",
    "Mejor valor",
    "Besserer Wert",
    "Valore migliore",
  ],
  points: [
    "Elo ratings",
    "Elo puanları",
    "Points Elo",
    "Puntos Elo",
    "Elo-Punkte",
    "Punti Elo",
  ],
  ranks: [
    "Rank positions",
    "Sıralamalar",
    "Classements",
    "Posiciones",
    "Rangplätze",
    "Posizioni",
  ],

  features: [
    "Pre-match features",
    "Maç öncesi değişkenler",
    "Variables avant match",
    "Variables previas",
    "Merkmale vor dem Match",
    "Variabili pre-partita",
  ],
  results: [
    "Results",
    "Sonuçlar",
    "Résultats",
    "Resultados",
    "Ergebnisse",
    "Risultati",
  ],
  settings: [
    "Settings",
    "Ayarlar",
    "Paramètres",
    "Ajustes",
    "Einstellungen",
    "Impostazioni",
  ],
  language: ["Language", "Dil", "Langue", "Idioma", "Sprache", "Lingua"],
  timeZoneLabel: [
    "Time zone",
    "Saat dilimi",
    "Fuseau horaire",
    "Zona horaria",
    "Zeitzone",
    "Fuso orario",
  ],
  local: [
    "Device time",
    "Cihaz saati",
    "Heure locale",
    "Hora local",
    "Ortszeit",
    "Ora locale",
  ],
  next: [
    "Up next",
    "Sıradaki",
    "À venir",
    "Próximamente",
    "Demnächst",
    "In arrivo",
  ],
  calendar: [
    "Tour calendar",
    "Turnuva takvimi",
    "Calendrier",
    "Calendario",
    "Turnierkalender",
    "Calendario",
  ],
  analysis: [
    "Match analysis",
    "Maç analizi",
    "Analyse du match",
    "Análisis del partido",
    "Matchanalyse",
    "Analisi della partita",
  ],
  filters: ["Filters", "Filtreler", "Filtres", "Filtros", "Filter", "Filtri"],
  all: ["All", "Tümü", "Tous", "Todos", "Alle", "Tutti"],
  apply: ["Apply", "Uygula", "Appliquer", "Aplicar", "Anwenden", "Applica"],
  saved: [
    "Saved",
    "Kaydedilenler",
    "Enregistrés",
    "Guardados",
    "Gespeichert",
    "Salvati",
  ],
  favorites: [
    "Favorites",
    "Favoriler",
    "Favoris",
    "Favoritos",
    "Favoriten",
    "Preferiti",
  ],
  save: [
    "Save match",
    "Maçı kaydet",
    "Enregistrer le match",
    "Guardar partido",
    "Match speichern",
    "Salva partita",
  ],
  remove: ["Remove", "Kaldır", "Supprimer", "Quitar", "Entfernen", "Elimina"],
  add: [
    "Add to favorites",
    "Favorilere ekle",
    "Ajouter aux favoris",
    "Añadir a favoritos",
    "Zu Favoriten hinzufügen",
    "Aggiungi ai preferiti",
  ],
  cache: [
    "Saved data · refresh failed",
    "Kayıtlı veri · yenilenemedi",
    "Données en cache · échec de mise à jour",
    "Datos guardados · error de conexión",
    "Gespeicherte Daten · Aktualisierung fehlgeschlagen",
    "Dati salvati · aggiornamento fallito",
  ],
  credit: [
    "Sources & credits",
    "Kaynaklar ve katkılar",
    "Sources et crédits",
    "Fuentes y créditos",
    "Quellen und Nachweise",
    "Fonti e crediti",
  ],
  about: [
    "Model details",
    "Model ayrıntıları",
    "Détails du modèle",
    "Detalles del modelo",
    "Modelldetails",
    "Dettagli del modello",
  ],
  track: [
    "Prediction record",
    "Tahmin geçmişi",
    "Bilan des pronostics",
    "Historial de pronósticos",
    "Prognosebilanz",
    "Storico dei pronostici",
  ],
  picks: [
    "Predictions",
    "Tahminler",
    "Pronostics",
    "Pronósticos",
    "Prognosen",
    "Pronostici",
  ],
  stats: [
    "Rankings",
    "Sıralamalar",
    "Classements",
    "Clasificación",
    "Ranglisten",
    "Classifiche",
  ],
  form: [
    "Recent form",
    "Güncel form",
    "Forme récente",
    "Forma reciente",
    "Aktuelle Form",
    "Forma recente",
  ],
  collection: [
    "Dream matchups",
    "Hayali eşleşmeler",
    "Duels de rêve",
    "Duelos de ensueño",
    "Traumduelle",
    "Sfide da sogno",
  ],
  noTime: [
    "Time to be confirmed",
    "Saat henüz belli değil",
    "Heure à confirmer",
    "Hora por confirmar",
    "Uhrzeit noch offen",
    "Orario da confermare",
  ],
  notBefore: [
    "Not before",
    "En erken",
    "Pas avant",
    "No antes de las",
    "Nicht vor",
    "Non prima delle",
  ],
  verified: [
    "Round confirmed after the match",
    "Tur maçtan sonra doğrulandı",
    "Tour confirmé après le match",
    "Ronda confirmada tras el partido",
    "Runde nach dem Match bestätigt",
    "Turno confermato dopo la partita",
  ],
  empty: [
    "Nothing saved yet",
    "Henüz kayıt yok",
    "Aucun élément enregistré",
    "Aún no hay elementos guardados",
    "Noch nichts gespeichert",
    "Nessun elemento salvato",
  ],
  back: ["Back", "Geri", "Retour", "Atrás", "Zurück", "Indietro"],
  close: ["Close", "Kapat", "Fermer", "Cerrar", "Schließen", "Chiudi"],
  win: ["Win", "Galibiyet", "Victoire", "Victoria", "Sieg", "Vittoria"],
  loss: ["Loss", "Mağlubiyet", "Défaite", "Derrota", "Niederlage", "Sconfitta"],
  updated: [
    "Updated",
    "Güncellendi",
    "Mis à jour",
    "Actualizado",
    "Aktualisiert",
    "Aggiornato",
  ],
  min: ["Minimum", "Alt sınır", "Minimum", "Mínimo", "Minimum", "Minimo"],
  max: ["Maximum", "Üst sınır", "Maximum", "Máximo", "Maximum", "Massimo"],
  player: [
    "Player profile",
    "Oyuncu profili",
    "Profil du joueur",
    "Perfil del jugador",
    "Spielerprofil",
    "Profilo del giocatore",
  ],
  test: [
    "Final test",
    "Nihai test",
    "Test final",
    "Prueba final",
    "Abschlusstest",
    "Test finale",
  ],
} as const;
export function dictionary(lang: Lang, zone: string) {
  const src = copy[lang],
    idx = ["en", "tr", "fr", "es", "de", "it"].indexOf(lang);
  const t = Object.fromEntries(
    Object.entries(text).map(([k, v]) => [k, v[idx]]),
  ) as Record<keyof typeof text, string>;
  const date = (
    v: string | number,
    options: Intl.DateTimeFormatOptions = {},
    utc = false,
  ) =>
    dateText(v, lang, utc ? "UTC" : zone, {
      day: "numeric",
      month: "short",
      ...options,
    });
  const start = (m: Pick<Match, "start_time_utc" | "schedule_precision">, weekday = false) => {
    const day: Intl.DateTimeFormatOptions = weekday ? { weekday: "short" } : {};
    if (m.schedule_precision === "tba") return t.noTime;
    if (m.schedule_precision === "date_only")
      return date(m.start_time_utc, day, true) + " · " + t.noTime;
    if (m.schedule_precision === "not_before") {
      const clock = dateText(m.start_time_utc, lang, zone, { hour: "2-digit", minute: "2-digit" });
      return date(m.start_time_utc, day) + " · " + t.notBefore + " " + clock;
    }
    return date(m.start_time_utc, { ...day, hour: "2-digit", minute: "2-digit" });
  };
  const round = (code: string) => {
    const day = /^DAY (\d+)$/i.exec(code);
    if (day) return src.rounds.day.replace("#", day[1]);
    return Object.hasOwn(src.rounds, code) ? src.rounds[code as keyof typeof src.rounds] : code;
  };
  const zoneName = (key: string) => key === "local" ? t.local
    : src.zones[key as keyof typeof src.zones] ?? key;
  const pickUnit = (count: number) =>
    (count === 1
      ? ["prediction", "tahmin", "pronostic", "pronóstico", "Prognose", "pronostico"]
      : ["predictions", "tahmin", "pronostics", "pronósticos", "Prognosen", "pronostici"])[idx];
  const formMark = (won: boolean) => (won ? t.win : t.loss)[0].toLocaleUpperCase(lang);
  const label = (s: string) =>
    /^DAY \d+$/i.test(s) ? round(s) :
    s === "TBD" ? "—" :
    s === "Carpet"
      ? t.carpet
      : s === "Overall"
        ? src.elo.overall
        : (src.labels[s as keyof typeof src.labels] ?? s);
  const num = (v: number | null | undefined, d = 0) =>
    v == null
      ? "—"
      : v.toLocaleString(lang, {
          minimumFractionDigits: d,
          maximumFractionDigits: d,
          useGrouping: false,
        });
  const [percentPrefix, percentSuffix] = new Intl.NumberFormat(lang, {
    style: "percent",
  }).format(0).split("0");
  const pct = (v: number | null, d = 1) =>
    v == null ? "—" : percentPrefix + num(v, d) + percentSuffix;
  return { ...t, ...src, lang, zone, date, start, label, round, zoneName, pickUnit, formMark, num, pct, percentPrefix, percentSuffix };
}
export type Copy = ReturnType<typeof dictionary>;
