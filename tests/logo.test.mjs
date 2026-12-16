import { test } from "node:test";
import assert from "node:assert/strict";
import { GeneticAlgorithm, defaultConfig } from "../dist/ga.js";
import {
  LOGO_GENES, LOGO_LAYOUTS, LOGO_PATTERN_PRESETS, LOGO_REFERENCE_FEATURES,
  LogoEvolutionSession, breedLogoGeneration, evolveLogos, logoDiversityMetrics,
  logoFitness, logoFitnessParts, logoGenomeDistance, logoProblem, logoSvg,
  layoutOf, normalizeLogoGenome, PREVIOUS_LOGO_GENOMES,
} from "../dist/logo.js";
import * as lib from "../dist/index.js";

test("v7 genome: 35 genes, five layout species all represented", () => {
  assert.equal(LOGO_GENES.length, 35);
  const session = new LogoEvolutionSession(42, 100);
  const layouts = new Set(session.population.map(layoutOf));
  assert.deepEqual([...layouts].sort(), [...LOGO_LAYOUTS].sort());
  for (const g of session.population) {
    for (const k of LOGO_GENES) assert.ok(g[k] >= 0 && g[k] <= 1, k);
  }
  const ga = new GeneticAlgorithm(logoProblem, { ...defaultConfig, seed: 1 });
  assert.ok(ga.population.length > 0);
});

test("quality-diversity run returns 12 distinct, balanced candidates", () => {
  const r = evolveLogos(42, 70, 120);
  assert.equal(r.candidates.length, 12);
  assert.ok(r.bestFitness > r.initialBest, `${r.initialBest} -> ${r.bestFitness}`);
  assert.ok(r.diversity.meanPairwiseDistance > 0.3,
    `mean pairwise ${r.diversity.meanPairwiseDistance}`);
  assert.ok(r.diversity.minPairwiseDistance > 0.18,
    `min pairwise ${r.diversity.minPairwiseDistance}`);
  assert.ok(r.diversity.layoutEntropy > 0.8);
  for (const layout of LOGO_LAYOUTS) {
    assert.ok((r.diversity.layoutCounts[layout] ?? 0) >= 1, layout);
    assert.ok((r.diversity.layoutCounts[layout] ?? 0) <= 3, layout);
  }
  assert.ok(r.diversity.minDistanceToPrevious > 0.15);
  assert.ok(r.archiveSize > PREVIOUS_LOGO_GENOMES.length);
  for (const c of r.candidates) {
    assert.equal(c.fitness, logoFitness(c.genome));
    for (const v of Object.values(c.objectives)) assert.ok(v >= 0 && v <= 1);
    assert.ok(c.svg.startsWith("<svg"));
    assert.ok(!/<text[\s>]/.test(c.svg));
    assert.ok(c.svg.includes("#d9a441"));
  }
});

test("seeded evolution is reproducible; layouts render differently", () => {
  const a = evolveLogos(7, 35, 80);
  const b = evolveLogos(7, 35, 80);
  assert.deepEqual(a.candidates.map((c) => c.fitness),
    b.candidates.map((c) => c.fitness));
  const svgs = LOGO_PATTERN_PRESETS.map((p) => logoSvg(p.genome));
  assert.equal(new Set(svgs).size, 5);
  for (const svg of svgs) {
    assert.ok(!/heartbeat|ecg|shield/i.test(
      svg.replace(/aria-label="[^"]*"/, "")));
  }
  assert.equal(logoSvg(LOGO_PATTERN_PRESETS[0].genome, "none")
    .includes("<rect"), false);
});

test("reference features and previous-shortlist penalty are encoded", () => {
  assert.equal(LOGO_REFERENCE_FEATURES.length, 13);
  assert.ok(LOGO_REFERENCE_FEATURES.every((r) => r.length === 18));
  const previous = PREVIOUS_LOGO_GENOMES[0];
  assert.equal(logoGenomeDistance(previous, previous), 0);
  const presetDistance = Math.min(...PREVIOUS_LOGO_GENOMES.map((g) =>
    logoGenomeDistance(LOGO_PATTERN_PRESETS[1].genome, g)));
  assert.ok(presetDistance > 0.25, `preset distance ${presetDistance}`);
  const parts = logoFitnessParts(normalizeLogoGenome({}));
  assert.ok(parts.pattern > 0 && parts.pattern <= 1);
  const metrics = logoDiversityMetrics(
    LOGO_PATTERN_PRESETS.map((p) => p.genome));
  assert.equal(Object.keys(metrics.layoutCounts).length, 5);
});

test("human-in-the-loop breeding preserves favourites and evolves", () => {
  const session = new LogoEvolutionSession(3, 80);
  const favorites = session.candidates(12).slice(0, 3).map((c) => c.genome);
  session.breedFavorites(favorites, 5);
  assert.ok(session.generation >= 5);
  assert.equal(session.candidates(12).length, 12);
  const bred = breedLogoGeneration(favorites, 3, 80, 4);
  assert.equal(bred.candidates.length, 12);
});

test("library exports the v7 logo world", () => {
  assert.equal(lib.VERSION, "7.0.0");
  for (const name of ["logoProblem", "logoSvg", "evolveLogos",
    "evolveLogoSeeds", "LogoEvolutionSession", "breedLogoGeneration",
    "LOGO_PATTERN_PRESETS", "LOGO_REFERENCE_FEATURES"]) {
    assert.ok(lib[name] !== undefined, name);
  }
});
