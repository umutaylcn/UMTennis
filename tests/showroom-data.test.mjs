import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";

const load = async path => JSON.parse(await readFile(new URL(path, import.meta.url), "utf8"));

test("Only explicitly selected Showroom players reuse the live match portrait", async () => {
  const [portraits, prime, dashboard, component] = await Promise.all([
    load("../app/showroom-portraits.json"), load("../app/prime-showroom-data.json"),
    readFile(new URL("../app/MatchDashboard.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/ShowroomPortrait.tsx", import.meta.url), "utf8"),
  ]);
  const scenarioPlayers = new Set(prime.matches.flatMap(m => [`${m.p1_name}|${m.p1_season}`, `${m.p2_name}|${m.p2_season}`]));
  assert.deepEqual(new Set(Object.keys(portraits)), scenarioPlayers);
  assert.equal(portraits["Novak Djokovic|2011"].file, "djokovic-rome-2016.webp");
  assert.ok(prime.matches.every(({ match_id }) => match_id !== -110));
  for (const [key, scale] of Object.entries({
    "Roger Federer|2006": 1.02, "Rafael Nadal|2010": 1.1, "Andy Murray|2016": 1.2,
    "Lleyton Hewitt|2002": 2,
  })) assert.equal(portraits[key].scale, scale);
  assert.equal(portraits["Lleyton Hewitt|2002"].cropSides, true);
  assert.equal(portraits["Roger Federer|2006"].homeSide,"left");
  assert.equal(portraits["Roger Federer|2006"].file,"federer-usopen-editorial-2006.webp");
  assert.equal(portraits["Andy Murray|2016"].homeSide,"left");
  assert.equal(portraits["Casper Ruud|2026"].homeSide,"left");
  assert.equal(portraits["Casper Ruud|2026"].scale,1.2);
  assert.equal(portraits["Taylor Fritz|2026"].scale,1.1);
  assert.deepEqual(Object.keys(portraits).filter(key=>portraits[key].source==="match").sort(),
    ["Alexander Zverev|2026","Ben Shelton|2026"]);
  assert.equal((dashboard.match(/matchPortrait={<PlayerPortrait/g) ?? []).length,2);
  assert.equal((dashboard.match(/primeMatch\?<ShowroomPortrait/g) ?? []).length, 2);
  assert.doesNotMatch(component, /\/players\/|PlayerPortrait/);
  const files = new Set(await readdir(new URL("../public/showroom/portraits/", import.meta.url)));
  for (const [key, { file, year, source }] of Object.entries(portraits)) {
    assert.ok(scenarioPlayers.has(key));
    if(source==="match"){assert.equal(file,undefined);continue;}
    assert.ok(files.has(file));
    assert.match(file, /^[a-z-]+-\d{4}\.webp$/);
    assert.ok(file.endsWith(`${year}.webp`));
    const data = await readFile(new URL(`../public/showroom/portraits/${file}`, import.meta.url));
    assert.equal(data.toString("ascii", 8, 12), "WEBP");
    assert.ok(data.includes(Buffer.from("ALPH")), `Missing transparent mask: ${file}`);
  }
});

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

test("Curated prime matches use distinct season snapshots and stay outside live data", async () => {
  const [prime, upcoming, previous, archive] = await Promise.all([
    load("../app/prime-showroom-data.json"),
    load("../public/data/upcoming.json"),
    load("../public/data/previous.json"),
    load("../public/data/elo-archive.json"),
  ]);
  assert.equal(prime.model, "production-ensemble");
  assert.equal(prime.snapshot, "season-end");
  assert.ok(prime.matches.some(match => match.p1_name === "Roger Federer" && match.p1_season === 2006 &&
    match.p2_name === "Rafael Nadal" && match.p2_season === 2010));
  for (const [left, right, surface] of [
    ["Pete Sampras", "Andre Agassi", "Hard"],
    ["Andy Murray", "Lleyton Hewitt", "Grass"],
  ]) {
    assert.ok(prime.matches.some(match => match.p1_name === left && match.p2_name === right && match.surface === surface),
      `Missing curated matchup: ${left} vs ${right}`);
  }
  assert.deepEqual(prime.matches.map(match=>match.match_id),[-101,-102,-103,-104,-105,-107,-111,-112,-113]);
  assert.deepEqual(prime.matches.slice(-3).map(match=>[match.p1_name,match.p2_name,match.surface,match.snapshot_kind]),[
    ["Jannik Sinner","Carlos Alcaraz","Hard","current"],
    ["Alexander Zverev","Casper Ruud","Clay","current"],
    ["Ben Shelton","Taylor Fritz","Grass","current"],
  ]);
  assert.equal(new Set(prime.matches.map(match => match.match_id)).size, prime.matches.length);
  const liveIds = new Set([...upcoming.matches, ...previous.matches].map(match => match.match_id));
  for (const match of prime.matches) {
    assert.ok(match.match_id < 0 && !liveIds.has(match.match_id));
    assert.equal(match.h2h_through_season, Math.min(match.p1_season, match.p2_season));
    assert.ok(Math.abs(match.p1_win_probability + match.p2_win_probability - 1) <= .0001);
    assert.equal(match.predicted_winner, match.p1_win_probability >= match.p2_win_probability ? match.p1_name : match.p2_name);
    assert.equal(match.h2h.matches, match.h2h.p1_wins + match.h2h.p2_wins);
    for (const side of ["p1", "p2"]) {
      const profile = match[`${side}_profile`];
      const season = match.snapshot_kind==="current"?archive.current:archive.seasons[match[`${side}_season`]];
      const row = season.find(([name]) => name === match[`${side}_name`]);
      const surfaceColumn = ["Overall", "Hard", "Clay", "Grass"].indexOf(match.surface) + 1;
      assert.equal(profile.elo, Math.round(row[1]));
      assert.equal(profile.surface_elo, Math.round(row[surfaceColumn]));
      assert.ok(profile.career.matches > 0);
      assert.equal(profile.last_10.form.length, 10);
    }
  }
});
