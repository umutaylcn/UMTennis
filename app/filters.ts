import type { Match } from "./MatchDashboard";
import { playerKey, fullName, type Result } from "./profile.ts";
import { previousTournamentName } from "./tournament-display.ts";
import { matchesSearch } from "./search.ts";
export function playerNames(m: Match | Result) {
  return [m.p1_name, m.p2_name].map((n) =>
    "match_status" in m ? fullName(m, n) : n,
  );
}
// Keep repeated row formatting off the expensive native Intl constructor path.
const formats = new Map<string, Intl.DateTimeFormat>();
export function dateText(
  value: string | number,
  lang: string,
  zone: string,
  options: Intl.DateTimeFormatOptions,
) {
  const key = JSON.stringify([lang, zone, options]);
  let format = formats.get(key);
  if (!format) {
    format = new Intl.DateTimeFormat(lang === "en" ? "en-GB" : lang, {
      timeZone: zone === "local" ? undefined : zone,
      ...options,
    });
    if (formats.size >= 64) formats.clear();
    formats.set(key, format);
  }
  return format.format(new Date(value));
}
export function day(m: Match, zone: string) {
  return m.schedule_precision === "tba"
    ? "tba"
    : dateText(
        m.start_time_utc,
        "sv-SE",
        m.schedule_precision === "date_only" ? "UTC" : zone,
        { year: "numeric", month: "2-digit", day: "2-digit" },
      );
}
export function stats(matches: Result[]) {
  const correct = matches.filter(
    (m) => m.match_status !== "defaulted" && m.prediction_correct,
  ).length;
  const count = matches.filter((m) => m.match_status !== "defaulted").length;
  return {
    correct,
    count,
    wrong: count - correct,
    void: matches.length - count,
    accuracy: count ? (100 * correct) / count : null,
  };
}
// One observation per match day in the viewer's time zone. Group first so
// simultaneous kick-offs and provider order never change the trend.
export function accuracyHistory(matches: Result[], zone: string) {
  const days = new Map<string, { count: number; correct: number }>();
  for (const match of matches) {
    if (match.match_status === "defaulted") continue;
    const date = dateText(match.start_time_utc, "sv-SE", zone, {
      year: "numeric", month: "2-digit", day: "2-digit",
    });
    const group = days.get(date) ?? { count: 0, correct: 0 };
    group.count++;
    if (match.prediction_correct) group.correct++;
    days.set(date, group);
  }
  let correct = 0, count = 0;
  return [...days.keys()].sort().map((date) => {
    const group = days.get(date)!;
    correct += group.correct;
    count += group.count;
    return { time: Date.parse(date), correct, count, accuracy: (100 * correct) / count };
  });
}

export const emptyFilter = {
  query: "",
  tournaments: [] as string[],
  rounds: [] as string[],
  surface: "",
  result: "",
  low: 50,
  high: 100,
  favorites: false,
};
export type Filter = typeof emptyFilter;
export function toggleOption(values: string[], item: string) {
  if (!item) return [];
  return values.includes(item)
    ? values.filter((v) => v !== item)
    : [...values, item];
}
export const identity = (m: Match | Result) =>
  [
    m.match_id,
    m.tournament_name,
    ...[m.p1_name, m.p2_name].map(playerKey).sort(),
  ].join("|");
export function matchTournament(m: Match | Result) {
  return "match_status" in m
    ? previousTournamentName(m.tournament_name)
    : m.tournament_name;
}
export function matchVerdict(m: Match | Result) {
  if (!("match_status" in m)) return "";
  return m.match_status === "defaulted"
    ? "void"
    : m.prediction_correct
      ? "correct"
      : "wrong";
}
export function filterMatches<T extends Match | Result>(
  matches: T[],
  f: Filter,
  favs: string[],
) {
  return matches.filter((m) => {
    const tour = matchTournament(m);
    return (
      (!f.tournaments.length || f.tournaments.includes(tour)) &&
      (!f.surface || m.surface === f.surface) &&
      (!f.rounds.length || f.rounds.includes(m.round)) &&
      (!f.result || matchVerdict(m) === f.result) &&
      m.confidence * 100 >= f.low &&
      m.confidence * 100 <= f.high &&
      (!f.favorites ||
        playerNames(m).some((name) => favs.includes(playerKey(name)))) &&
      matchesSearch(f.query, [
        ...playerNames(m),
        m.p1_name,
        m.p2_name,
        tour,
        m.tournament_name,
        m.round,
      ])
    );
  });
}
const order = [
  "F",
  "SF",
  "QF",
  "R16",
  "R32",
  "R64",
  "R128",
  "R256",
  "RR",
  "Q3",
  "Q2",
  "Q1",
];
function stage(round: string) {
  const index = order.indexOf(round.toUpperCase());
  return index < 0 ? order.length : index;
}

// The day is already applied. Ignore just the category being edited so a second
// tournament or round remains selectable while other groups follow the draft.
export function filterOptions(
  items: (Match | Result)[],
  draft: Filter,
  favorites: string[],
) {
  // Evaluate the fuzzy search once, even for large result archives.
  const pool = filterMatches(
    items,
    { ...emptyFilter, query: draft.query, low: draft.low, high: draft.high },
    favorites,
  );
  const matching = (patch: Partial<Filter>) =>
    filterMatches(pool, { ...draft, ...patch, query: "" }, favorites);
  const unique = (values: string[]) =>
    Array.from(new Set(values.filter(Boolean)));
  const tournaments = unique(
    matching({ tournaments: [] }).map(matchTournament),
  ).sort();
  const rounds = unique(matching({ rounds: [] }).map((m) => m.round)).sort(
    (a, b) => stage(a) - stage(b) || a.localeCompare(b),
  );
  const surfaces = unique(matching({ surface: "" }).map((m) => m.surface));
  const verdicts = new Set(matching({ result: "" }).map(matchVerdict));
  const results = (["correct", "wrong", "void"] as const).filter((key) =>
    verdicts.has(key),
  );
  const hasFavorites =
    favorites.length > 0 && matching({ favorites: true }).length > 0;
  return {
    tournaments,
    rounds,
    surfaces,
    results,
    hasFavorites,
    count: matching({}).length,
  };
}
