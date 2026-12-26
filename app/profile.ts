// Shared with the native app. Only validated feed predictions enter Results.
import type { Archive } from "./EloArchive";
import { normalizeSearchText } from "./search.ts";
import { previousTournamentName } from "./tournament-display.ts";
export type Result = {
  actual_played_at_utc?: string;
  match_id: number;
  start_time_utc: string;
  tournament_name: string;
  surface: string;
  round: string;
  round_at_prediction?: string;
  round_verified_after_match?: boolean;
  p1_name: string;
  p2_name: string;
  p1_win_probability: number;
  p2_win_probability: number;
  predicted_side?: "p1" | "p2";
  predicted_winner: string;
  confidence: number;
  actual_side?: "p1" | "p2";
  actual_winner: string;
  actual_loser: string;
  match_status: string;
  prediction_correct: boolean | null;
  winner_sets?: number;
  loser_sets?: number;
};
export type TournamentSection = {
  key: string;
  title: string;
  surface: string;
  year: string;
  data: Result[];
};
// The feed is newest first. Keep its order within each tournament and
// place the tournament with the most recent matching fixture first.
export function resultSections(matches: Result[]) {
  const groups = new Map<string, TournamentSection>();
  for (const match of matches) {
    const title = previousTournamentName(match.tournament_name);
    const year = match.start_time_utc.slice(0, 4);
    const key = JSON.stringify([year, title, match.surface]);
    let section = groups.get(key);
    if (!section) {
      section = { key, title, year, surface: match.surface, data: [] };
      groups.set(key, section);
    }
    section.data.push(match);
  }
  return [...groups.values()];
}
export function visibleSections(
  groups: TournamentSection[],
  collapsed: ReadonlySet<string>,
) {
  return groups.map((group) =>
    collapsed.has(group.key) ? { ...group, data: [] } : group,
  );
}
export function sideStats(m: Result) {
  const skip = m.match_status === "defaulted";
  const winner =
    m.actual_side ??
    (m.actual_winner === m.p1_name
      ? "p1"
      : m.actual_winner === m.p2_name
        ? "p2"
        : null);
  const pick =
    m.predicted_side ??
    (m.predicted_winner === m.p1_name
      ? "p1"
      : m.predicted_winner === m.p2_name
        ? "p2"
        : null);
  const verdict = skip ? "void" : m.prediction_correct ? "correct" : "wrong";
  const players = (["p1", "p2"] as const).map((side) => ({
    side,
    name: side === "p1" ? m.p1_name : m.p2_name,
    probability: side === "p1" ? m.p1_win_probability : m.p2_win_probability,
    predicted: side === pick,
    won: side === winner && !skip,
    sets:
      skip || !winner
        ? null
        : ((side === winner ? m.winner_sets : m.loser_sets) ?? null),
  }));
  return { verdict, players } as const;
}
const aliases: Record<string, string> = {
  "daniel adolfo vallejo": "adolfo daniel vallejo",
  "yunchaokete bu": "bu yunchaokete",
  "coleman chak lam wong": "coleman wong",
};
export function playerKey(name: string) {
  const key = normalizeSearchText(name);
  return Object.hasOwn(aliases, key) ? aliases[key] : key;
}
export const dimensions = ["Overall", "Hard", "Clay", "Grass"] as const;
export function playerRatings(name: string, archive: Archive) {
  const key = playerKey(name);
  const find = <T extends [string, ...unknown[]]>(rows: T[]) =>
    rows.find((r) => r[0] === name) ??
    rows.find((r) => playerKey(r[0]) === key);
  const current = find(archive.current);
  const seasons = Object.entries(archive.seasons)
    .map(([year, rows]) => ({ year, values: find(rows) }))
    .sort((a, b) => a.year.localeCompare(b.year));
  return dimensions.map((surface, i) => {
    const value = current?.[i + 1] as number | null | undefined;
    const points = seasons.flatMap(({ year, values }) => {
      const y = values?.[i + 1] as number | null | undefined;
      return y == null ? [] : [{ x: year, y }];
    });
    const row = find(archive.peaks[surface]);
    const peak = row ? { value: row[1], year: row[2] } : null;
    const bestSeason = points.reduce<(typeof points)[number] | null>(
      (best, p) => (!best || p.y > best.y ? p : best),
      null,
    );
    const rank =
      value == null
        ? null
        : 1 +
          archive.current.filter((r) => {
            const n = r[i + 1] as number | null;
            return (
              n != null &&
              (n > value ||
                (n === value && r[0].localeCompare(current![0]) < 0))
            );
          }).length;
    return { surface, value, rank, points, peak, bestSeason };
  });
}
export type Ratings = ReturnType<typeof playerRatings>;
type Pair<T> = [T, T];
type Metric = number | null;
export const metrics = [
  "aces",
  "doubleFaults",
  "serve",
  "return",
  "bpSaved",
] as const;
type Line = [Metric, Metric, Metric, Metric, Metric];
type Stored = [
  string,
  string,
  string,
  string,
  string,
  boolean,
  string,
  Pair<Metric>,
  Pair<number>[],
  Pair<Line>,
  (string | null)?,
];
export type PlayerMatch = {
  date: string;
  tournamentId?: string;
  event: string;
  surface: string;
  round: string;
  opponent: string;
  won: boolean | null;
  status: string;
  sets: Pair<Metric>;
  games: Pair<number>[];
  lines: Pair<Line> | null;
  model?: {
    probability: number;
    pick: string;
    verdict: "correct" | "wrong" | "void";
  };
};
export type Snapshot = Readonly<Record<string, string>>;
function storedMatches(key: string, index: Snapshot): PlayerMatch[] {
  if (!Object.hasOwn(index, key)) return [];
  const block = index[key];
  const records: Stored[] = JSON.parse(block);
  return records.map(
    ([
      date,
      event,
      surface,
      round,
      opponent,
      won,
      status,
      sets,
      games,
      lines,
      tournamentId,
    ]) => ({
      date,
      tournamentId: tournamentId ?? undefined,
      event,
      surface,
      round,
      opponent,
      won: status === "defaulted" ? null : won,
      status,
      sets,
      games,
      lines,
    }),
  );
}
// The September–October 2026 previous feed used abbreviated display names.
const shortNames2026: Record<string, string> = {
  "T. Skatov": "Timofey Skatov",
  "K. Nishikori": "Kei Nishikori",
  "H. Rune": "Holger Rune",
  "U. Humbert": "Ugo Humbert",
  "A. Davidovich Fokina": "Alejandro Davidovich Fokina",
};
export function fullName(m: Result, name: string) {
  return m.start_time_utc.startsWith("2026-") &&
    Object.hasOwn(shortNames2026, name)
    ? shortNames2026[name]
    : name;
}
type LiveResult = PlayerMatch & { model: NonNullable<PlayerMatch["model"]> };

function liveMatch(m: Result, side: 0 | 1): LiveResult {
  const { players, verdict } = sideStats(m),
    player = players[side],
    other = players[1 - side];
  return {
    date: m.actual_played_at_utc ?? m.start_time_utc,
    event: previousTournamentName(m.tournament_name),
    surface: m.surface,
    round: m.round,
    opponent: fullName(m, other.name),
    won: player.won ? true : other.won ? false : null,
    status: m.match_status,
    sets: [player.sets, other.sets],
    games: [],
    lines: null,
    model: {
      probability: m.confidence,
      pick: fullName(m, m.predicted_winner),
      verdict,
    },
  };
}
function sameMatch(m: PlayerMatch, n: PlayerMatch) {
  return (
    n.event === m.event &&
    n.surface === m.surface &&
    playerKey(n.opponent) === playerKey(m.opponent) &&
    Math.abs(Date.parse(n.date) - Date.parse(m.date)) < 48 * 3600000 &&
    (m.round === n.round || (m.round !== "RR" && n.round !== "RR"))
  );
}
// Keep the feed's order and outcome. Supplement only one compatible record.
function withBoxScore(match: LiveResult, prior?: PlayerMatch): LiveResult {
  if (
    !prior ||
    match.won === null ||
    prior.won !== match.won ||
    match.sets.some((v, j) => v != null && v !== prior.sets[j])
  )
    return match;
  return {
    ...match,
    lines: prior.lines,
    games: prior.games,
    sets: [match.sets[0] ?? prior.sets[0], match.sets[1] ?? prior.sets[1]],
  };
}

export function resultDetails(row: Result, index: Snapshot) {
  const name = fullName(row, row.p1_name);
  const match = liveMatch(row, 0);
  const candidates = storedMatches(playerKey(name), index).filter((m) =>
    sameMatch(m, match),
  );
  return {
    name,
    match: withBoxScore(
      match,
      candidates.length === 1 ? candidates[0] : undefined,
    ),
  };
}

export function playerMatches(
  name: string,
  previous: readonly Result[],
  index: Snapshot = {},
) {
  const key = playerKey(name);
  const matches = storedMatches(key, index);
  const known = new Map<string, number[]>();
  for (const [i, match] of matches.entries()) {
    const opponent = playerKey(match.opponent);
    const group = known.get(opponent) ?? [];
    group.push(i);
    known.set(opponent, group);
  }
  const seen = new Set<number>();
  for (const row of previous) {
    if (seen.has(row.match_id) || /\blaver\s+cup\b/i.test(row.tournament_name))
      continue;
    const side =
      playerKey(fullName(row, row.p1_name)) === key
        ? 0
        : playerKey(fullName(row, row.p2_name)) === key
          ? 1
          : null;
    if (side === null) continue;
    const match = liveMatch(row, side);
    seen.add(row.match_id);
    const i = known
      .get(playerKey(match.opponent))
      ?.find((j) => !matches[j].model && sameMatch(matches[j], match));
    if (i == null) {
      matches.push(match);
      continue;
    }
    matches[i] = {
      ...withBoxScore(match, matches[i]),
      tournamentId: matches[i].tournamentId,
    };
  }
  return matches.sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
}
// Some ATP seasons start in December of the preceding calendar year.
export function matchSeason(match: PlayerMatch) {
  return (match.tournamentId ?? match.date).slice(0, 4);
}
export function historySurfaces(matches: PlayerMatch[]) {
  const surfaces = new Set(matches.map((m) => m.surface));
  return ["Hard", "Clay", "Grass", "Carpet"].filter((s) => surfaces.has(s));
}
export function filterHistory(
  matches: PlayerMatch[],
  season: string,
  surface = "Overall",
) {
  return matches.filter(
    (m) =>
      (season === "all" || matchSeason(m) === season) &&
      (surface === "Overall" || m.surface === surface),
  );
}
export function record(matches: PlayerMatch[]) {
  const counted = matches.filter((m) => m.won !== null);
  const wins = counted.filter((m) => m.won).length;
  return {
    wins,
    losses: counted.length - wins,
    count: counted.length,
    rate: counted.length ? (100 * wins) / counted.length : null,
  };
}
export function performance(matches: PlayerMatch[]) {
  const valid = matches.filter(
    (m) => m.status === "completed" && m.won !== null,
  );
  return metrics.map((metric, i) => {
    const samples = valid.flatMap((m) => m.lines?.[0][i] ?? []);
    return {
      metric,
      count: samples.length,
      average: samples.length
        ? samples.reduce((a, b) => a + b, 0) / samples.length
        : null,
    };
  });
}
export function tournaments(matches: PlayerMatch[]) {
  const groups = new Map<string, PlayerMatch[]>();
  for (const m of matches) {
    const id =
      m.tournamentId ?? JSON.stringify([m.event, matchSeason(m), m.surface]);
    const group = groups.get(id) ?? [];
    group.push(m);
    groups.set(id, group);
  }
  return [...groups].map(([id, rows]) => {
    const last = rows[0];
    const outcome:
      "unknown" | "champion" | "finalist" | "group" | "latest" | "exit" =
      last.won == null
        ? "unknown"
        : last.round === "F"
          ? last.won
            ? "champion"
            : "finalist"
          : last.round === "RR"
            ? "group"
            : last.won || !last.round
              ? "latest"
              : "exit";
    return { id, last, outcome, rows, ...record(rows) };
  });
}
export type Tournament = ReturnType<typeof tournaments>[number];
