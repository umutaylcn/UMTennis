import assert from "node:assert/strict";
import test from "node:test";
import copy from "../app/labels.json" with { type: "json" };
import { comparisons, position, ticks } from "../app/benchmarks.ts";

test("Model compares paired predictions before rounding percentage points", () => {
  assert.deepEqual(comparisons.map(({total, extra, lift, low, high}) =>
    [total, extra, low.toFixed(2), high.toFixed(2), lift.toFixed(2)]), [
    [7872, 174, "63.95", "66.16", "2.21"],
    [7892, 148, "64.32", "66.19", "1.88"],
  ]);
});

test("Benchmark ticks and both markers share the 62–68% scale", () => {
  ticks.forEach((tick, index) => {
    assert.ok(Math.abs(position(tick) - 100 * index / 3) < 1e-8);
  });
  for (const {low, high, start, span} of comparisons) {
    assert.ok(start > 0 && span > 0 && start + span < 100);
    assert.ok(Math.abs(start - (low - 62) / 6 * 100) < 1e-8);
    assert.ok(Math.abs(start + span - (high - 62) / 6 * 100) < 1e-8);
  }
});

test("All languages use the same accuracy term in Results and Model", () => {
  const terms = {
    en: "Accuracy", tr: "Doğruluk yüzdesi", fr: "Taux de réussite",
    es: "Porcentaje de aciertos", de: "Trefferquote", it: "Accuratezza",
  };
  for (const [lang, labels] of Object.entries(copy)) {
    assert.equal(labels.history.accuracy, Reflect.get(terms, lang));
    assert.equal(labels.model.accuracy, labels.history.accuracy);
    assert.deepEqual(Object.keys(labels.model).sort(), Object.keys(copy.en.model).sort());
    assert.ok(Object.values(labels.model).every(value => value.trim().length > 0));
  }
});

test("Every language covers all interface keys, time zones and tournament rounds", () => {
  assert.deepEqual(Object.keys(copy).sort(), ["de", "en", "es", "fr", "it", "tr"]);
  assert.equal(Object.keys(copy.en.zones).length, 18);
  for (const [lang, labels] of Object.entries(copy)) {
    assert.deepEqual(Object.keys(labels).sort(), Object.keys(copy.en).sort(), lang);
    for (const [key, section] of Object.entries(copy.en)) {
      const translated = Reflect.get(labels, key);
      assert.deepEqual(Object.keys(translated).sort(), Object.keys(section).sort(), lang + "." + key);
      for (const value of Object.values(translated)) {
        assert.ok(typeof value === "string" && value.trim().length > 0, lang + "." + key);
      }
    }
    assert.match(labels.rounds.day, /#/);
    assert.equal(new Set(Object.values(labels.zones)).size, 18);
    assert.equal(new Set(Object.values(labels.rounds)).size, Object.keys(labels.rounds).length);
  }
});
