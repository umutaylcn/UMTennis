import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const load = async path => JSON.parse(await readFile(new URL(path, import.meta.url), "utf8"));

test("Showroom scenarios use saved model output without entering live data", async () => {
  const [demo, upcoming, previous] = await Promise.all([
    load("../app/showroom-data.json"),
    load("../public/data/upcoming.json"),
    load("../public/data/previous.json"),
  ]);
  const publicIds = new Set([...upcoming.matches, ...previous.matches].map(match => match.match_id));
  assert.ok(demo.matches.length >= 6);
  assert.ok(Date.parse(demo.state_as_of_utc) < Date.parse(demo.scenario_date));
  assert.equal(new Set(demo.matches.map(match => match.match_id)).size, demo.matches.length);
  for (const match of demo.matches) {
    assert.ok(match.match_id < 0 && !publicIds.has(match.match_id));
    assert.equal(match.start_time_utc.slice(0, 10), demo.scenario_date);
    assert.equal(match.state_as_of_utc, demo.state_as_of_utc);
    assert.ok(Math.abs(match.p1_win_probability + match.p2_win_probability - 1) <= .0001);
    assert.equal(match.predicted_winner, match.p1_win_probability >= match.p2_win_probability ? match.p1_name : match.p2_name);
    assert.equal(match.h2h.matches, match.h2h.p1_wins + match.h2h.p2_wins);
    for (const profile of [match.p1_profile, match.p2_profile]) {
      assert.ok(profile.career.matches > 0);
      assert.ok(profile.last_10.form.length > 0);
    }
  }
});
