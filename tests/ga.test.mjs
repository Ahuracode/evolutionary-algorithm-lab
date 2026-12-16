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

import { knapsackProblem, knapsackTotals, KNAPSACK_CAPACITY, rastriginProblem,
  landscapeValue, imageProblem, neuroProblem, simulateNeuro } from "../dist/problems.js";

test("knapsack respects capacity and gains value", () => {
  const ga = new GeneticAlgorithm(knapsackProblem, { ...defaultConfig, populationSize: 120, mutationRate: 0.04, seed: 4 });
  for (let i = 0; i < 200; i++) ga.step();
  const { weight, value } = knapsackTotals(ga.best.genome);
  assert.ok(weight <= KNAPSACK_CAPACITY, `weight ${weight}`);
  assert.ok(value > 150, `value ${value}`);
});
test("rastrigin landscape approaches global minimum", () => {
  assert.equal(landscapeValue("rastrigin", 0, 0), 0);
  const ga = new GeneticAlgorithm(rastriginProblem, { ...defaultConfig, populationSize: 140, mutationRate: 0.12, seed: 8 });
  for (let i = 0; i < 300; i++) ga.step();
  assert.ok(ga.best.fitness > -2, `fitness ${ga.best.fitness}`);
});
test("image evolution improves toward target", () => {
  const ga = new GeneticAlgorithm(imageProblem, { ...defaultConfig, populationSize: 90, mutationRate: 0.1, seed: 6 });
  const first = ga.best.fitness;
  for (let i = 0; i < 120; i++) ga.step();
  assert.ok(ga.best.fitness > first + 0.08, `${first} -> ${ga.best.fitness}`);
});
test("neuroevolution learns to eat", () => {
  const ga = new GeneticAlgorithm(neuroProblem, { ...defaultConfig, populationSize: 110, mutationRate: 0.08, seed: 13 });
  for (let i = 0; i < 160; i++) ga.step();
  assert.ok(simulateNeuro(ga.best.genome).eaten >= 2, `eaten ${simulateNeuro(ga.best.genome).eaten}`);
});
test("island model with migration still evolves", () => {
  const ga = new GeneticAlgorithm(creatureProblem, { ...defaultConfig, islands: 4, migrationInterval: 10, seed: 17 });
  const first = ga.best.fitness;
  for (let i = 0; i < 120; i++) ga.step();
  assert.ok(ga.best.fitness > first);
  assert.equal(ga.population.length, defaultConfig.populationSize);
});
test("adaptive mutation boosts rate when diversity collapses", () => {
  const ga = new GeneticAlgorithm(textProblem, { ...defaultConfig, adaptiveMutation: true, mutationRate: 0.03, populationSize: 60, seed: 2 });
  for (let i = 0; i < 400 && ga.best.fitness < 1; i++) ga.step();
  assert.ok(ga.history.some((h) => h.mutationRate > 0.03), "rate should adapt upward");
});
test("export/import round-trips and continues identically", () => {
  const a = new GeneticAlgorithm(creatureProblem, { ...defaultConfig, seed: 31 });
  for (let i = 0; i < 40; i++) a.step();
  const snapshot = JSON.parse(JSON.stringify(a.exportRun()));
  const b = new GeneticAlgorithm(creatureProblem, { ...defaultConfig, seed: 999 });
  b.importRun(snapshot);
  for (let i = 0; i < 25; i++) { a.step(); b.step(); }
  assert.equal(b.best.fitness, a.best.fitness);
  assert.equal(b.generation, a.generation);
});
test("hall of fame and snapshots are recorded", () => {
  const ga = new GeneticAlgorithm(creatureProblem, { ...defaultConfig, seed: 23 });
  for (let i = 0; i < 50; i++) ga.step();
  assert.ok(ga.hallOfFame.length >= 2);
  assert.ok(ga.hallOfFame[0].fitness >= ga.hallOfFame[1].fitness);
  assert.equal(ga.snapshots.length, 51);
  assert.ok(ga.history.every((h) => h.diversity >= 0));
});

import { runRace } from "../dist/race.js";
test("algorithm race: equal budget, GA beats random, all feasible", () => {
  const r = runRace(42, 12000);
  assert.equal(r.racers.length, 4);
  for (const racer of r.racers) {
    assert.ok(racer.weight <= KNAPSACK_CAPACITY, `${racer.kind} weight ${racer.weight}`);
    assert.ok(racer.series.length >= 2);
    assert.ok(racer.value > 120, `${racer.kind} value ${racer.value}`);
  }
  const ga = r.racers.find((x) => x.kind === "ga");
  const random = r.racers.find((x) => x.kind === "random");
  assert.ok(ga.value > random.value, `GA ${ga.value} vs random ${random.value}`);
  assert.ok(["ga", "greedy", "annealing"].includes(r.winner));
  assert.deepEqual(runRace(42, 12000).racers.map((x) => x.value), r.racers.map((x) => x.value));
});

import { Nsga2, dominates, nondominatedSort, objectivesOf } from "../dist/pareto.js";
test("pareto dominance and nondominated sorting", () => {
  assert.ok(dominates({ value: 100, weight: 40, volume: 30 }, { value: 90, weight: 45, volume: 35 }));
  assert.ok(!dominates({ value: 100, weight: 50, volume: 30 }, { value: 90, weight: 45, volume: 35 }));
  const mk = (value, weight, volume) => ({ genome: [], objectives: { value, weight, volume }, rank: -1, crowding: 0 });
  const fronts = nondominatedSort([mk(100, 40, 30), mk(90, 45, 35), mk(80, 30, 20)]);
  assert.equal(fronts[0].length, 2);
  assert.equal(fronts[1].length, 1);
});
test("NSGA-II front is nondominated and hypervolume grows", () => {
  const nsga = new Nsga2(120, 42);
  const hv0 = nsga.hypervolume();
  for (let i = 0; i < 120; i++) nsga.step();
  const front = nsga.front;
  assert.ok(front.length >= 5, `front ${front.length}`);
  for (const a of front) for (const b of front) {
    if (a !== b) assert.ok(!dominates(a.objectives, b.objectives), "front member dominates another");
  }
  assert.ok(nsga.hypervolume() > hv0, `${hv0} -> ${nsga.hypervolume()}`);
  assert.ok(Math.max(...front.map((i) => i.objectives.value)) >= 180);
  assert.deepEqual(objectivesOf(front[0].genome), front[0].objectives);
});

import { carProblem, simulateLap, TRACK_LENGTH } from "../dist/problems.js";
test("racing cars evolve faster laps", () => {
  assert.ok(TRACK_LENGTH > 1000);
  const ga = new GeneticAlgorithm(carProblem, { ...defaultConfig, populationSize: 100, mutationRate: 0.08, seed: 15 });
  const first = simulateLap(ga.best.genome).lapTime;
  for (let i = 0; i < 160; i++) ga.step();
  const lap = simulateLap(ga.best.genome);
  assert.ok(lap.lapTime < first * 0.92, `${first.toFixed(2)} -> ${lap.lapTime.toFixed(2)}`);
  assert.equal(lap.sectorSpeeds.length, 10);
  for (const v of [ga.best.genome.power, ga.best.genome.grip, ga.best.genome.aero]) {
    assert.ok(v >= 0 && v <= 1);
  }
});

import { PRESENTATION_STEPS, PRESENTATION_TOTAL_SECONDS } from "../dist/presentation.js";
test("presentation mode steps are complete and bilingual", () => {
  assert.ok(PRESENTATION_STEPS.length >= 6);
  assert.ok(PRESENTATION_TOTAL_SECONDS >= 50 && PRESENTATION_TOTAL_SECONDS <= 120);
  const modes = new Set(["creatures", "tsp", "text", "knapsack", "landscape", "image", "neuro", "race", "pareto", "cars"]);
  for (const step of PRESENTATION_STEPS) {
    assert.ok(modes.has(step.mode), step.mode);
    assert.ok(step.title.fa && step.title.en && step.narration.fa.length > 40 && step.narration.en.length > 40);
    assert.ok(step.seconds >= 5);
  }
});

import * as lib from "../dist/index.js";
test("library entry point exports engine, race, NSGA-II and problems", () => {
  assert.equal(lib.VERSION, "5.0.0");
  for (const name of ["GeneticAlgorithm", "defaultConfig", "Rng", "runRace", "Nsga2",
    "creatureProblem", "tspProblem", "knapsackProblem", "carProblem", "neuroProblem",
    "PRESENTATION_STEPS"]) {
    assert.ok(lib[name] !== undefined, name);
  }
  const ga = new lib.GeneticAlgorithm(lib.carProblem, { ...lib.defaultConfig, seed: 5 });
  ga.step();
  assert.ok(Number.isFinite(ga.best.fitness));
});
