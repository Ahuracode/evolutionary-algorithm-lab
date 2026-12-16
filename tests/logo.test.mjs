import { test } from "node:test";
import assert from "node:assert/strict";
import { GeneticAlgorithm, defaultConfig } from "../dist/ga.js";
import {
  LOGO_GENES, logoProblem, logoSvg, logoFitness, logoFitnessParts, evolveLogos,
} from "../dist/logo.js";
import * as lib from "../dist/index.js";

test("logo genome has all brand genes in [0,1]", () => {
  const ga = new GeneticAlgorithm(logoProblem, { ...defaultConfig, seed: 42 });
  for (const ind of ga.population) {
    for (const k of LOGO_GENES) {
      assert.ok(ind.genome[k] >= 0 && ind.genome[k] <= 1, `${k}=${ind.genome[k]}`);
    }
  }
  assert.equal(LOGO_GENES.length, 25);
});

test("logo fitness parts are bounded and total improves with evolution", () => {
  const r = evolveLogos(42, 160, 140);
  assert.ok(r.bestFitness > r.initialBest + 0.15,
    `${r.initialBest} -> ${r.bestFitness}`);
  assert.ok(r.bestFitness > 0.9, `best ${r.bestFitness}`);
  for (const c of r.candidates) {
    for (const v of Object.values(c.parts)) assert.ok(v >= 0 && v <= 1);
    assert.equal(c.fitness, logoFitness(c.genome));
    assert.equal(c.parts.total, logoFitnessParts(c.genome).total);
  }
});

test("seeded logo evolution is reproducible and returns 6 distinct candidates", () => {
  const a = evolveLogos(42, 160, 140);
  const b = evolveLogos(42, 160, 140);
  assert.equal(a.bestFitness, b.bestFitness);
  assert.equal(a.candidates.length, 6);
  assert.deepEqual(a.candidates.map((c) => c.fitness),
    b.candidates.map((c) => c.fitness));
  const keys = new Set(a.candidates.map((c) =>
    LOGO_GENES.map((k) => c.genome[k].toFixed(3)).join(",")));
  assert.equal(keys.size, 6);
  for (let i = 1; i < a.candidates.length; i++) {
    assert.ok(a.candidates[i - 1].fitness >= a.candidates[i].fitness);
  }
});

test("logo SVG contains cap/book/path/stethoscope and no text/shield/heartbeat", () => {
  const { candidates } = evolveLogos(42, 40, 80);
  const svg = candidates[0].svg;
  assert.ok(svg.startsWith("<svg"));
  assert.ok(svg.includes('viewBox="0 0 400 400"'));
  assert.ok(!/<text[\s>]/.test(svg), "no text element");
  assert.ok(!/heartbeat|ecg|shield/i.test(svg.replace(/aria-label="[^"]*"/, "")));
  // navy family + gold accent are present as hex colours
  assert.ok(/#[0-9a-f]{6}/i.test(svg));
  assert.ok(svg.includes("#d9a441"), "gold tassel/chestpiece accent");
  assert.equal(logoSvg(candidates[0].genome, "none").includes("<rect"), false);
});

test("library exports the logo world", () => {
  assert.equal(lib.VERSION, "6.2.0");
  for (const name of ["logoProblem", "logoSvg", "logoFitness", "evolveLogos", "LOGO_GENES", "LOGO_PATTERN_PRIORS"]) {
    assert.ok(lib[name] !== undefined, name);
  }
});

test("reference-collection pattern priors are encoded and rewarded", async () => {
  const { LOGO_PATTERN_PRIORS } = await import("../dist/logo.js");
  assert.ok(LOGO_PATTERN_PRIORS.symmetry > 0.8);
  assert.ok(LOGO_PATTERN_PRIORS.centerStack > 0.8);
  assert.ok(LOGO_PATTERN_PRIORS.compassSize > 0.5);
  const atPrior = logoFitnessParts({ ...LOGO_PATTERN_PRIORS });
  assert.ok(atPrior.pattern > 0.95, `pattern ${atPrior.pattern}`);
  const offPattern = logoFitnessParts({ ...LOGO_PATTERN_PRIORS,
    compassSize: 0, centerStack: 0, symmetry: 0, arcLaurel: 0, arrowRise: 0 });
  assert.ok(atPrior.pattern > offPattern.pattern + 0.4);
  assert.ok(logoSvg({ ...LOGO_PATTERN_PRIORS }).includes("<polygon"),
    "compass star rendered");
});
