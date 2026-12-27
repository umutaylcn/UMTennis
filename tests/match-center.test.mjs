import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import {
  day,
  filterMatches,
  filterOptions,
  emptyFilter,
  stats,
  accuracyHistory,
} from "../app/filters.ts";
import {
  resultSections,
  playerKey,
  playerRatings,
  playerMatches,
  resultDetails,
  historySurfaces,
  filterHistory,
  fullName,
  tournaments,
  performance,
} from "../app/profile.ts";
import {
  historyShard,
  previous,
  upcoming,
  ratings,
  snapshot,
} from "../app/feeds.ts";
import { archiveFeed } from "../app/archive.ts";

const read = (path) =>
  JSON.parse(
    readFileSync(new URL("../public/" + path, import.meta.url), "utf8"),
  );
const feed = previous(read("data/previous.json"));
const results = feed.matches.filter(
  (m) => !/\blaver\s+cup\b/i.test(m.tournament_name),
);
const raw = {};
function history(name) {
  const key = playerKey(name);
  if (!raw[key]) {
    const block = read(historyShard(key).slice(1))[key];
    if (block)
      raw[key] = inflateSync(Buffer.from(block.slice(3), "base64")).toString();
  }
  return raw;
}
test("only archived model predictions contribute to the scoreboard", () => {
  const s = stats(results);
  assert.equal(s.count + s.void, results.length);
  assert.equal(s.correct + s.wrong, s.count);
  assert.equal(
    resultSections(results).flatMap((g) => g.data).length,
    results.length,
  );
  if (feed.generated_at_utc.startsWith("2026-12-09")) {
    assert.deepEqual(
      [feed.count, results.length, s.count, s.correct, s.accuracy.toFixed(2)],
      [415, 412, 411, 267, "64.96"],
    );
  }
});
test("box scores supplement compatible results without replacing outcomes", () => {
  let detailed = 0;
  for (const row of results) {
    const { match } = resultDetails(row, history(fullName(row, row.p1_name)));
    if (match.lines) detailed++;
    assert.equal(match.model.pick, fullName(row, row.predicted_winner));
    if (row.match_status === "defaulted")
      assert.equal(match.model.verdict, "void");
  }
  if (feed.generated_at_utc.startsWith("2026-12-09"))
    assert.equal(detailed, 411);
  const m = results[0];
  assert.equal(resultDetails({ ...m, winner_sets: 99 }, raw).match.lines, null);
});
test("new results reach both profiles before the detailed history is updated", () => {
  const row = {
    ...results[0],
    start_time_utc: "2027-01-05T12:00:00Z",
    actual_played_at_utc: "2027-01-05T12:00:00Z",
    match_id: 99999999,
    p1_name: "Player One", p2_name: "Player Two",
    actual_side: "p2", actual_winner: "Player Two", actual_loser: "Player One",
    predicted_side: "p1", predicted_winner: "Player One",
    p1_win_probability: 0.65, p2_win_probability: 0.35, confidence: 0.65,
    match_status: "completed", prediction_correct: false,
    winner_sets: 2, loser_sets: 1,
  };
  for (const name of [row.p1_name, row.p2_name]) {
    const list = playerMatches(name, [row, row], {});
    assert.equal(list.length, 1);
    assert.equal(list[0].won, name === row.p2_name);
    assert.equal(list[0].model.pick, row.p1_name);
    assert.equal(list[0].model.verdict, "wrong");
    assert.equal(list[0].lines, null);
    assert.equal(filterHistory(list, "2027").length, 1);
  }
});
test("multiple rounds and tournaments intersect with surface and confidence", () => {
  const input = [
    {
      ...results[0],
      tournament_name: "Rome",
      round: "F",
      surface: "Clay",
      confidence: 0.76,
    },
    {
      ...results[0],
      tournament_name: "Rome",
      round: "QF",
      surface: "Clay",
      confidence: 0.72,
    },
    {
      ...results[0],
      tournament_name: "Madrid",
      round: "SF",
      surface: "Clay",
      confidence: 0.68,
    },
    {
      ...results[0],
      tournament_name: "Paris",
      round: "SF",
      surface: "Hard",
      confidence: 0.8,
    },
  ];
  const f = {
    ...emptyFilter,
    rounds: ["F", "SF"],
    tournaments: ["Rome", "Madrid"],
    surface: "Clay",
  };
  assert.deepEqual(filterMatches(input, f, []), [input[0], input[2]]);
  assert.deepEqual(filterOptions(input, f, []).rounds, ["F", "SF", "QF"]);
  assert.deepEqual(filterOptions(input, f, []).tournaments, ["Madrid", "Rome"]);
  assert.deepEqual(filterMatches(input, { ...f, low: 70 }, []), [input[0]]);
  assert.equal(
    filterMatches(input, { ...f, favorites: true }, [
      playerKey(input[0].p1_name),
    ]).length,
    2,
  );
});
test("dates respect precision across time zones", () => {
  const m = { start_time_utc: "2026-12-01T00:30:00Z" };
  assert.equal(day(m, "America/New_York"), "2026-11-30");
  assert.equal(
    day({ ...m, schedule_precision: "date_only" }, "America/New_York"),
    "2026-12-01",
  );
  assert.equal(day({ ...m, schedule_precision: "tba" }, "UTC"), "tba");
});
test("all profile shards are indexed correctly and include multi-court career records", () => {
  let players = 0;
  for (let i = 0; i < 64; i++) {
    const file = "history/" + i + ".json";
    for (const [name, block] of Object.entries(read(file))) {
      assert.equal(historyShard(name), "/" + file);
      assert.ok(
        Array.isArray(
          JSON.parse(inflateSync(Buffer.from(block.slice(3), "base64"))),
        ),
      );
      players++;
    }
  }
  assert.ok(players > 2400);
  const nadal = playerMatches("Rafael Nadal", results, history("Rafael Nadal"));
  assert.deepEqual(historySurfaces(nadal).slice(0, 3), [
    "Hard",
    "Clay",
    "Grass",
  ]);
  assert.ok(filterHistory(nadal, "2010", "Grass").length >= 7);
  assert.ok(tournaments(nadal).some((e) => e.outcome === "champion"));
  assert.ok(performance(nadal).every((m) => m.count > 0));
  const archive = archiveFeed(ratings(read("data/elo-archive.json")));
  assert.ok(playerRatings("Ben Shelton", archive)[0].peak);
  assert.deepEqual(archiveFeed(structuredClone(archive)), archive);
});
test("incomplete snapshots are rejected and cannot replace a good cache", async () => {
  const data = read("data/upcoming.json");
  assert.throws(() => upcoming({ ...data, count: data.count + 1 }));
  assert.throws(() => previous({ ...feed, matches: [{}], count: 1 }));
  const original = globalThis.caches;
  let saved;
  try {
    globalThis.caches = {
      open: async () => ({
        put: async (_, r) => {
          saved = r;
        },
        match: async () => saved.clone(),
      }),
    };
    const path = "/data/upcoming.json";
    const ok = await snapshot(path, async () => Response.json(data), upcoming);
    assert.equal(ok.stale, false);
    for (const request of [
      async () => Response.json({}),
      async () => {
        throw Error("offline");
      },
    ]) {
      const fallback = await snapshot(path, request, upcoming);
      assert.equal(fallback.stale, true);
      assert.deepEqual(fallback.data, data);
    }
  } finally {
    globalThis.caches = original;
  }
});

test("accuracy timeline groups local match days, ignores defaults and ends at the filtered total", () => {
  const row = (time, hit) => ({
    start_time_utc: time, prediction_correct: hit, match_status: hit == null ? "defaulted" : "completed",
  });
  const rows = [
    row("2027-01-01T02:00:00Z", true),
    row("2026-12-31T23:00:00Z", false),
    row("2026-12-30T18:00:00Z", true),
    row("2027-01-02T15:00:00Z", null),
  ];
  const series = accuracyHistory(rows, "Europe/Istanbul");
  assert.deepEqual(series.map(p => p.count), [1, 3]);
  assert.equal(series[1].accuracy, stats(rows).accuracy);
  assert.equal(accuracyHistory(rows, "UTC").length, 3);
  assert.deepEqual(accuracyHistory(rows.slice(-1), "local"), []);
});
