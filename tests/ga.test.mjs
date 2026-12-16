import { test } from "node:test";
import assert from "node:assert/strict";
import { GeneticAlgorithm, defaultConfig } from "../dist/ga.js";
import { Rng } from "../dist/rng.js";
import { creatureProblem, tspProblem, textProblem, routeLength, TARGET } from "../dist/problems.js";

test("seeded RNG is reproducible", () => {
  const a = new Rng(7), b = new Rng(7);
  assert.deepEqual([a.next(), a.next(), a.next()], [b.next(), b.next(), b.next()]);
});
test("creatures improve over generations", () => {
  const ga = new GeneticAlgorithm(creatureProblem, { ...defaultConfig, seed: 3 });
  const first = ga.best.fitness;
  for (let i = 0; i < 120; i++) ga.step();
  assert.ok(ga.best.fitness > first, `${ga.best.fitness} > ${first}`);
  assert.ok(ga.best.fitness > 0.75);
});
test("elitism keeps best fitness monotonic", () => {
  const ga = new GeneticAlgorithm(creatureProblem, { ...defaultConfig, seed: 9 });
  let prev = -Infinity;
  for (let i = 0; i < 60; i++) { ga.step(); assert.ok(ga.best.fitness >= prev); prev = ga.best.fitness; }
});
test("roulette selection also evolves", () => {
  const ga = new GeneticAlgorithm(textProblem, { ...defaultConfig, selection: "roulette", populationSize: 200, mutationRate: 0.03, seed: 5 });
  for (let i = 0; i < 150; i++) ga.step();
  assert.ok(ga.best.fitness > 0.6);
});
test("TSP route stays a valid permutation and shortens", () => {
  const ga = new GeneticAlgorithm(tspProblem, { ...defaultConfig, populationSize: 120, mutationRate: 0.05, seed: 11 });
  const first = routeLength(ga.best.genome);
  for (let i = 0; i < 250; i++) ga.step();
  assert.equal(new Set(ga.best.genome).size, ga.best.genome.length);
  assert.ok(routeLength(ga.best.genome) < first * 0.75, `${routeLength(ga.best.genome)} vs ${first}`);
});
test("text evolution approaches the target", () => {
  const ga = new GeneticAlgorithm(textProblem, { ...defaultConfig, populationSize: 240, mutationRate: 0.03, seed: 21 });
  for (let i = 0; i < 250 && ga.best.fitness < 1; i++) ga.step();
  assert.ok(ga.best.fitness >= 0.9, ga.best.genome);
  assert.equal(ga.best.genome.length, TARGET.length);
});
test("same seed, same evolution", () => {
  const run = () => { const ga = new GeneticAlgorithm(creatureProblem, { ...defaultConfig, seed: 77 });
    for (let i = 0; i < 30; i++) ga.step(); return ga.best.fitness; };
  assert.equal(run(), run());
});
