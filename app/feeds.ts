import type { Match, Prediction } from "./MatchDashboard";
import type { Result, Snapshot } from "./profile";
import type { Archive } from "./EloArchive";

type Feed<T> = { count: number; generated_at_utc: string; matches: T[] };
type Upcoming = Feed<Match> & { predictions: Record<string, Prediction> };
function validRow(m: Match | Result) {
  return (
    Number.isFinite(m?.match_id) &&
    Number.isFinite(Date.parse(m.start_time_utc)) &&
    [m.p1_name, m.p2_name, m.tournament_name, m.surface, m.round].every(
      (v) => typeof v === "string",
    ) &&
    [m.p1_win_probability, m.p2_win_probability, m.confidence].every(
      (v) => Number.isFinite(v) && v >= 0 && v <= 1,
    )
  );
}
function validList(data: Feed<Match | Result>) {
  return (
    Number.isFinite(Date.parse(data.generated_at_utc)) &&
    Array.isArray(data.matches) &&
    data.matches.length === data.count &&
    data.matches.every(validRow)
  );
}
export function upcoming(data: Upcoming) {
  if (
    !validList(data) ||
    !data.predictions ||
    Object.keys(data.predictions).length !== data.count ||
    !data.matches.every((m) => {
      const p = data.predictions[String(m.match_id)];
      return (
        Number.isFinite(m.match_strength) &&
        validRow(p) &&
        Number.isFinite(Date.parse(p.state_as_of_utc)) &&
        typeof p.predicted_winner === "string" &&
        p.p1_name === m.p1_name &&
        p.p2_name === m.p2_name &&
        p.match_id === m.match_id &&
        p.h2h &&
        [p.p1_profile, p.p2_profile].every(
          (v) =>
            v?.career &&
            [v.last_5, v.last_10, v.surface_last_10].every(
              (form) =>
                typeof form?.form === "string" &&
                Number.isFinite(form.wins) &&
                Number.isFinite(form.losses),
            ),
        )
      );
    })
  )
    throw Error("Incomplete fixtures");
  return data;
}
export function previous(data: Feed<Result>) {
  if (
    !validList(data) ||
    !data.matches.every(
      (m) =>
        typeof m.predicted_winner === "string" &&
        (m.match_status === "defaulted" ||
          typeof m.prediction_correct === "boolean"),
    )
  )
    throw Error("Incomplete results");
  return data;
}
export function ratings(data: Archive) {
  const rows = (list: unknown, length = 5) =>
    Array.isArray(list) &&
    list.length > 0 &&
    list.every(
      (r) =>
        Array.isArray(r) &&
        r.length === length &&
        typeof r[0] === "string" &&
        Number.isFinite(r[1]) &&
        r.slice(2).every((n) => n === null || Number.isFinite(n)),
    );
  if (
    !Number.isFinite(Date.parse(data.stateAsOf)) ||
    !rows(data.current) ||
    !Object.keys(data.seasons).length ||
    !Object.values(data.seasons).every((list) => rows(list)) ||
    !(["Overall", "Hard", "Clay", "Grass"] as const).every((k) =>
      rows(data.peaks[k], 4),
    )
  )
    throw Error("Incomplete Elo");
  return data;
}

// Only the validated JSON is persisted. A stale response remains subject to
// the same expiry rules as a fresh one. Storage is optional in private mode.
export async function snapshot<T>(
  url: string,
  load: () => Promise<Response>,
  validate: (json: T) => T,
  signal?: AbortSignal,
) {
  const cache = await Promise.resolve()
    .then(() => caches.open("umt-feeds-v2"))
    .catch(() => null);
  try {
    const response = await load();
    if (!response.ok) throw Error(url);
    const data = validate(await response.json());
    signal?.throwIfAborted();
    await cache?.put(url, Response.json(data)).catch(() => {});
    return { data, stale: false };
  } catch (error) {
    signal?.throwIfAborted();
    const saved = await cache?.match(url);
    if (!saved) throw error;
    return { data: validate(await saved.json()), stale: true };
  }
}

export function historyShard(key: string) {
  let h = 0;
  for (const c of key) h = (31 * h + c.charCodeAt(0)) % 64;
  return "/history/" + h + ".json";
}
export async function historyFor(key: string, signal?: AbortSignal) {
  const path = historyShard(key);
  const { data } = await snapshot(
    path,
    () => fetch(path, { cache: "no-cache", signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(15000)])
      : AbortSignal.timeout(15000) }),
    (rows: Snapshot) => {
      if (
        !Object.keys(rows).length ||
        Object.values(rows).some(
          (v) => typeof v !== "string" || !v.startsWith("z1:"),
        )
      )
        throw Error("Invalid player archive");
      return rows;
    },
    signal,
  );
  if (!Object.hasOwn(data, key)) return {};
  const bytes = Uint8Array.from(atob(data[key].slice(3)), (c) =>
    c.charCodeAt(0),
  );
  const stream = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream("deflate"));
  const raw = await new Response(stream).text();
  if (!Array.isArray(JSON.parse(raw))) throw Error("Invalid match history");
  return { [key]: raw };
}
