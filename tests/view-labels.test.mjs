import assert from "node:assert/strict";
import test from "node:test";
import { sectionLabels, showroomRoundLabel, surfaceLabel } from "../app/view-labels.ts";

test("Showroom and Rankings share localized surface names for every site language", () => {
  const expected = {
    en: ["Showroom", "Rankings", "Hard", "Clay", "Grass"],
    tr: ["Düellolar", "Sıralama", "Sert", "Toprak", "Çim"],
    fr: ["Duels", "Classement", "Dur", "Terre battue", "Gazon"],
    es: ["Duelos", "Clasificación", "Dura", "Tierra batida", "Hierba"],
    de: ["Duelle", "Rangliste", "Hartplatz", "Sand", "Rasen"],
    it: ["Sfide", "Classifica", "Cemento", "Terra battuta", "Erba"],
  };
  for (const [language, labels] of Object.entries(expected)) {
    assert.deepEqual(
      [sectionLabels[language].showroom, sectionLabels[language].rankings, ...["Hard", "Clay", "Grass"].map(surface => surfaceLabel(surface, language))],
      labels,
    );
  }
});

test("Showroom localizes round labels without changing round codes or labels it does not recognize", () => {
  assert.equal(showroomRoundLabel("QF", "tr"), "ÇF");
  assert.equal(showroomRoundLabel("SF", "de"), "HF");
  assert.equal(showroomRoundLabel("F", "en"), "F");
  assert.equal(showroomRoundLabel("R32", "fr"), "R32");
});
