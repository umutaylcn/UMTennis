import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("Elo archive supports independent historical seasons and real current ratings", async () => {
  const archive = JSON.parse(await readFile(new URL("../public/data/elo-archive.json", import.meta.url), "utf8"));
  const federer = archive.seasons["2012"].find(row => row[0] === "Roger Federer");
  const nadal = archive.seasons["2016"].find(row => row[0] === "Rafael Nadal");
  assert.ok(federer && nadal);
  assert.ok(archive.current.some(row => row[0] === "Jannik Sinner"));
  assert.notDeepEqual(federer, archive.seasons["2016"].find(row => row[0] === "Roger Federer"));
  for (const [dimension, index] of [["Overall",1],["Hard",2],["Clay",3],["Grass",4]]) {
    const peak = archive.peaks[dimension].find(row => row[0] === "Rafael Nadal");
    assert.ok(peak[1] >= nadal[index]);
    assert.ok(archive.seasons[String(peak[2])]);
    assert.ok(Number.isFinite(peak[3]), "overall rating must be available at the same peak");
  }
});
